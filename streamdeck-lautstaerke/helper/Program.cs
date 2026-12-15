// AudioHelper: Standard-Ausgabe- und -Eingabegerät über die Windows Core Audio API steuern.
//
// Protokoll (zeilenweise, UTF-8). <flow> ist "output" oder "input".
//   stdin  → get | list
//            step <flow> <schrittweite> <ticks> | set <flow> <0..1>
//            mute <flow> | unmute <flow> | togglemute <flow>
//            setdefault <geräte-id>
//            quit
//   stdout ← {"flow":"output","device":{"id":"…","name":"Lautsprecher","detail":"Realtek(R) Audio"},"volume":0.42,"muted":false}
//            {"flow":"input","device":null,"volume":0,"muted":false}     (kein Gerät dieser Art aktiv)
//            {"devices":{"output":[{…}],"input":[{…}]}}
//            {"error":"…"}
// Änderungen durch Windows oder andere Programme (Lautstärke, Stumm, Standardgerät,
// Geräte an-/abgesteckt) werden von selbst gemeldet.

using System.Collections.Concurrent;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace AudioHelper;

internal static class Program
{
	internal static readonly BlockingCollection<Action> Queue = new();
	private static readonly object OutLock = new();
	private static readonly TextWriter Out = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)) { AutoFlush = true };

	internal static IMMDeviceEnumerator Enumerator = null!;
	private static readonly Endpoint Output = new(EDataFlow.Render, "output");
	private static readonly Endpoint Input = new(EDataFlow.Capture, "input");
	private static readonly DeviceCallback DeviceCb = new();
	private static bool _listQueued;

	[MTAThread]
	private static int Main()
	{
		try
		{
			Enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
			Check(Enumerator.RegisterEndpointNotificationCallback(DeviceCb));
		}
		catch (Exception ex)
		{
			WriteError("Audio-API nicht verfügbar: " + ex.Message);
			return 1;
		}

		Output.Bind();
		Input.Bind();
		Output.Emit();
		Input.Emit();
		EmitDeviceList();

		// stdin in eigenem Thread lesen; Befehle laufen nacheinander im Hauptthread.
		new Thread(() =>
		{
			string? line;
			while ((line = Console.In.ReadLine()) != null)
			{
				var cmd = line.Trim();
				if (cmd == "quit") break;
				if (cmd.Length > 0) Queue.TryAdd(() => Handle(cmd));
			}
			Queue.CompleteAdding(); // Elternprozess weg → beenden
		}) { IsBackground = true, Name = "stdin" }.Start();

		foreach (var work in Queue.GetConsumingEnumerable())
		{
			try { work(); }
			catch (Exception ex) { WriteError(ex.Message); }
		}

		Output.Unbind();
		Input.Unbind();
		try { Enumerator.UnregisterEndpointNotificationCallback(DeviceCb); } catch { /* egal beim Beenden */ }
		return 0;
	}

	private static void Handle(string cmd)
	{
		var parts = cmd.Split(' ', StringSplitOptions.RemoveEmptyEntries);
		switch (parts[0])
		{
			case "get":
				Output.Emit();
				Input.Emit();
				return;
			case "list":
				EmitDeviceList();
				return;
			case "setdefault":
				SetDefault(cmd.Substring("setdefault".Length).Trim());
				return;
		}

		var ep = parts.Length > 1 && parts[1] == "input" ? Input : parts.Length > 1 && parts[1] == "output" ? Output : null;
		if (ep == null)
		{
			WriteError("Unbekannter Befehl: " + cmd);
			return;
		}
		ep.Handle(parts[0], parts);
	}

	/// <summary>Gerät als Standard für Konsole und Multimedia setzen (wie „Als Standard festlegen“ in Windows).</summary>
	private static void SetDefault(string id)
	{
		if (id.Length == 0) return;
		var policy = (IPolicyConfig)new PolicyConfigClient();
		try
		{
			Check(policy.SetDefaultEndpoint(id, ERole.Console));
			Check(policy.SetDefaultEndpoint(id, ERole.Multimedia));
		}
		finally
		{
			Marshal.ReleaseComObject(policy);
		}
		// Der Wechsel kommt über OnDefaultDeviceChanged zurück.
	}

	internal static void QueueDeviceList()
	{
		// Mehrere Benachrichtigungen kurz hintereinander zu einer Liste zusammenfassen.
		lock (OutLock)
		{
			if (_listQueued) return;
			_listQueued = true;
		}
		Queue.TryAdd(() =>
		{
			lock (OutLock) _listQueued = false;
			EmitDeviceList();
		});
	}

	private static void EmitDeviceList() =>
		Write($"{{\"devices\":{{\"output\":{ListDevices(EDataFlow.Render)},\"input\":{ListDevices(EDataFlow.Capture)}}}}}");

	private static string ListDevices(EDataFlow flow)
	{
		var items = new List<string>();
		if (Enumerator.EnumAudioEndpoints(flow, DEVICE_STATE_ACTIVE, out var coll) != 0) return "[]";
		try
		{
			coll.GetCount(out var count);
			for (uint i = 0; i < count; i++)
			{
				if (coll.Item(i, out var dev) != 0) continue;
				try { items.Add(DescribeDevice(dev)); }
				catch { /* Gerät gerade verschwunden */ }
				finally { Marshal.ReleaseComObject(dev); }
			}
		}
		finally
		{
			Marshal.ReleaseComObject(coll);
		}
		return "[" + string.Join(",", items) + "]";
	}

	internal static string DescribeDevice(IMMDevice device)
	{
		Check(device.GetId(out var id));
		string name = "Audiogerät", detail = "";
		if (device.OpenPropertyStore(STGM_READ, out var store) == 0)
		{
			name = ReadString(store, PKey.DeviceDesc) ?? ReadString(store, PKey.FriendlyName) ?? name;
			detail = ReadString(store, PKey.InterfaceFriendlyName) ?? "";
			Marshal.ReleaseComObject(store);
		}
		return $"{{\"id\":{Json(id)},\"name\":{Json(name)},\"detail\":{Json(detail)}}}";
	}

	private static string? ReadString(IPropertyStore store, PropertyKey key)
	{
		if (store.GetValue(ref key, out var pv) != 0) return null;
		try
		{
			return pv.vt == VT_LPWSTR && pv.p != IntPtr.Zero ? Marshal.PtrToStringUni(pv.p) : null;
		}
		finally
		{
			PropVariantClear(ref pv);
		}
	}

	internal static void WriteError(string message) => Write($"{{\"error\":{Json(message)}}}");

	internal static void Write(string line)
	{
		lock (OutLock)
		{
			try { Out.WriteLine(line); }
			catch (IOException) { Environment.Exit(0); } // Pipe zu → Elternprozess weg
		}
	}

	private static string Json(string s) => JsonSerializer.Serialize(s);

	internal static float ParseFloat(string[] parts, int i, float fallback) =>
		parts.Length > i && float.TryParse(parts[i], NumberStyles.Float, CultureInfo.InvariantCulture, out var f) && float.IsFinite(f) ? f : fallback;

	internal static void Check(int hr)
	{
		if (hr < 0) Marshal.ThrowExceptionForHR(hr);
	}

	internal static Endpoint? ForFlow(EDataFlow flow) => flow == EDataFlow.Render ? Output : flow == EDataFlow.Capture ? Input : null;

	private sealed class DeviceCallback : IMMNotificationClient
	{
		// Laut Doku dürfen die Enumerator-Methoden nicht direkt im Callback aufgerufen werden → Queue.
		public int OnDefaultDeviceChanged(EDataFlow flow, ERole role, string? id)
		{
			if (role == ERole.Multimedia && ForFlow(flow) is { } ep) Queue.TryAdd(() => { ep.Bind(); ep.Emit(); });
			return 0;
		}

		public int OnDeviceStateChanged(string id, int state) { QueueDeviceList(); return 0; }
		public int OnDeviceAdded(string id) { QueueDeviceList(); return 0; }
		public int OnDeviceRemoved(string id) { QueueDeviceList(); return 0; }

		public int OnPropertyValueChanged(string id, PropertyKey key)
		{
			// Gerät wurde umbenannt → neuen Namen melden.
			if (key.fmtid == PKey.FriendlyName.fmtid && key.pid == PKey.FriendlyName.pid)
			{
				QueueDeviceList();
				Queue.TryAdd(() => { Output.RebindIf(id); Input.RebindIf(id); });
			}
			return 0;
		}
	}

	internal const int CLSCTX_ALL = 0x17;
	private const int STGM_READ = 0;
	private const int DEVICE_STATE_ACTIVE = 1;
	private const ushort VT_LPWSTR = 31;
	internal const uint E_NOTFOUND = 0x80070490;

	[DllImport("ole32.dll")]
	private static extern int PropVariantClear(ref PropVariant pv);
}

/// <summary>Das Standardgerät einer Richtung (Ausgabe oder Eingabe) samt Lautstärke-Callback.</summary>
internal sealed class Endpoint : IAudioEndpointVolumeCallback
{
	private readonly EDataFlow _flow;
	private readonly string _name;
	private IMMDevice? _device;
	private IAudioEndpointVolume? _volume;
	private string? _id;
	private volatile string? _deviceJson;
	private Guid _context = Guid.NewGuid();

	public Endpoint(EDataFlow flow, string name)
	{
		_flow = flow;
		_name = name;
	}

	public void Bind()
	{
		Unbind();
		try
		{
			Program.Check(Program.Enumerator.GetDefaultAudioEndpoint(_flow, ERole.Multimedia, out var device));
			var iid = typeof(IAudioEndpointVolume).GUID;
			Program.Check(device.Activate(ref iid, Program.CLSCTX_ALL, IntPtr.Zero, out var obj));
			_device = device;
			_volume = (IAudioEndpointVolume)obj;
			Program.Check(_volume.RegisterControlChangeNotify(this));
			device.GetId(out _id);
			_deviceJson = Program.DescribeDevice(device);
		}
		catch (COMException ex) when ((uint)ex.HResult == Program.E_NOTFOUND)
		{
			Unbind(); // kein Gerät dieser Richtung aktiv
		}
		catch (Exception ex)
		{
			Unbind();
			Program.WriteError($"Gerät ({_name}) nicht verfügbar: {ex.Message}");
		}
	}

	public void Unbind()
	{
		if (_volume != null)
		{
			try { _volume.UnregisterControlChangeNotify(this); } catch { /* Gerät evtl. schon weg */ }
			Marshal.ReleaseComObject(_volume);
		}
		if (_device != null) Marshal.ReleaseComObject(_device);
		_volume = null;
		_device = null;
		_id = null;
		_deviceJson = null;
	}

	public void RebindIf(string id)
	{
		if (_id != id) return;
		Bind();
		Emit();
	}

	public void Handle(string cmd, string[] parts)
	{
		if (_volume == null)
		{
			Bind(); // evtl. ist inzwischen ein Gerät da
			if (_volume == null) { Emit(); return; }
		}

		switch (cmd)
		{
			case "step":
			{
				var size = Math.Clamp(Program.ParseFloat(parts, 2, 0.02f), 0.001f, 1f);
				var ticks = Program.ParseFloat(parts, 3, 1f);
				Program.Check(_volume.GetMasterVolumeLevelScalar(out var cur));
				// Auf Vielfache der Schrittweite einrasten (wie die Lautstärketasten von Windows).
				var target = Math.Clamp(MathF.Round(cur / size + ticks) * size, 0f, 1f);
				Program.Check(_volume.SetMasterVolumeLevelScalar(target, ref _context));
				// Lauter drehen hebt die Stummschaltung auf, wie bei den Lautstärketasten.
				if (ticks > 0)
				{
					Program.Check(_volume.GetMute(out var muted));
					if (muted) Program.Check(_volume.SetMute(false, ref _context));
				}
				break;
			}
			case "set":
				Program.Check(_volume.SetMasterVolumeLevelScalar(Math.Clamp(Program.ParseFloat(parts, 2, 0f), 0f, 1f), ref _context));
				break;
			case "mute":
				Program.Check(_volume.SetMute(true, ref _context));
				break;
			case "unmute":
				Program.Check(_volume.SetMute(false, ref _context));
				break;
			case "togglemute":
			{
				Program.Check(_volume.GetMute(out var muted));
				Program.Check(_volume.SetMute(!muted, ref _context));
				break;
			}
			default:
				Program.WriteError("Unbekannter Befehl: " + cmd);
				return;
		}
		// Der Volume-Callback meldet die Änderung ohnehin; falls sich nichts geändert hat
		// (z. B. schon bei 100 %), soll die Anzeige trotzdem eine Antwort bekommen.
		Emit();
	}

	public void Emit()
	{
		var volume = _volume;
		if (volume == null)
		{
			Program.Write($"{{\"flow\":\"{_name}\",\"device\":null,\"volume\":0,\"muted\":false}}");
			return;
		}
		try
		{
			Program.Check(volume.GetMasterVolumeLevelScalar(out var vol));
			Program.Check(volume.GetMute(out var muted));
			EmitState(vol, muted);
		}
		catch (Exception ex)
		{
			// Gerät ist evtl. gerade verschwunden – neu binden.
			Program.WriteError(ex.Message);
			Program.Queue.TryAdd(() => { Bind(); Emit(); });
		}
	}

	private void EmitState(float volume, bool muted)
	{
		var dev = _deviceJson ?? "null";
		Program.Write($"{{\"flow\":\"{_name}\",\"device\":{dev},\"volume\":{volume.ToString("0.####", CultureInfo.InvariantCulture)},\"muted\":{(muted ? "true" : "false")}}}");
	}

	// IAudioEndpointVolumeCallback – kommt auf einem Thread der Audio-API.
	public int OnNotify(IntPtr data)
	{
		// AUDIO_VOLUME_NOTIFICATION_DATA: GUID (16) | BOOL bMuted (4) | float fMasterVolume (4) | …
		var muted = Marshal.ReadInt32(data, 16) != 0;
		var volume = BitConverter.Int32BitsToSingle(Marshal.ReadInt32(data, 20));
		EmitState(volume, muted);
		return 0;
	}
}

// ---- COM-Interop -------------------------------------------------------------------------------

internal enum EDataFlow { Render = 0, Capture = 1, All = 2 }
internal enum ERole { Console = 0, Multimedia = 1, Communications = 2 }

[StructLayout(LayoutKind.Sequential)]
internal struct PropertyKey
{
	public Guid fmtid;
	public int pid;
	public PropertyKey(string guid, int id) { fmtid = new Guid(guid); pid = id; }
}

internal static class PKey
{
	public static readonly PropertyKey FriendlyName = new("a45c254e-df1c-4efd-8020-67d146a850e0", 14);
	public static readonly PropertyKey DeviceDesc = new("a45c254e-df1c-4efd-8020-67d146a850e0", 2);
	public static readonly PropertyKey InterfaceFriendlyName = new("026e516e-b814-414b-83cd-856d6fef4822", 2);
}

[StructLayout(LayoutKind.Sequential)]
internal struct PropVariant
{
	public ushort vt;
	public ushort r1, r2, r3;
	public IntPtr p;
	public IntPtr p2;
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
internal class MMDeviceEnumeratorComObject { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IMMDeviceEnumerator
{
	[PreserveSig] int EnumAudioEndpoints(EDataFlow flow, int stateMask, out IMMDeviceCollection devices);
	[PreserveSig] int GetDefaultAudioEndpoint(EDataFlow flow, ERole role, out IMMDevice device);
	[PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
	[PreserveSig] int RegisterEndpointNotificationCallback(IMMNotificationClient client);
	[PreserveSig] int UnregisterEndpointNotificationCallback(IMMNotificationClient client);
}

[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IMMDeviceCollection
{
	[PreserveSig] int GetCount(out uint count);
	[PreserveSig] int Item(uint index, out IMMDevice device);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IMMDevice
{
	[PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object obj);
	[PreserveSig] int OpenPropertyStore(int access, out IPropertyStore store);
	[PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
	[PreserveSig] int GetState(out int state);
}

[ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IPropertyStore
{
	[PreserveSig] int GetCount(out int count);
	[PreserveSig] int GetAt(int index, out PropertyKey key);
	[PreserveSig] int GetValue(ref PropertyKey key, out PropVariant value);
	[PreserveSig] int SetValue(ref PropertyKey key, ref PropVariant value);
	[PreserveSig] int Commit();
}

[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IAudioEndpointVolume
{
	[PreserveSig] int RegisterControlChangeNotify(IAudioEndpointVolumeCallback cb);
	[PreserveSig] int UnregisterControlChangeNotify(IAudioEndpointVolumeCallback cb);
	[PreserveSig] int GetChannelCount(out uint count);
	[PreserveSig] int SetMasterVolumeLevel(float levelDb, ref Guid context);
	[PreserveSig] int SetMasterVolumeLevelScalar(float level, ref Guid context);
	[PreserveSig] int GetMasterVolumeLevel(out float levelDb);
	[PreserveSig] int GetMasterVolumeLevelScalar(out float level);
	[PreserveSig] int SetChannelVolumeLevel(uint channel, float levelDb, ref Guid context);
	[PreserveSig] int SetChannelVolumeLevelScalar(uint channel, float level, ref Guid context);
	[PreserveSig] int GetChannelVolumeLevel(uint channel, out float levelDb);
	[PreserveSig] int GetChannelVolumeLevelScalar(uint channel, out float level);
	[PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid context);
	[PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
	[PreserveSig] int GetVolumeStepInfo(out uint step, out uint stepCount);
	[PreserveSig] int VolumeStepUp(ref Guid context);
	[PreserveSig] int VolumeStepDown(ref Guid context);
	[PreserveSig] int QueryHardwareSupport(out uint mask);
	[PreserveSig] int GetVolumeRange(out float minDb, out float maxDb, out float incrementDb);
}

[ComImport, Guid("657804FA-D6AD-4496-8A60-352752AF4F89"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IAudioEndpointVolumeCallback
{
	[PreserveSig] int OnNotify(IntPtr data);
}

[ComImport, Guid("7991EEC9-7E89-4D85-8390-6C703CEC60C0"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IMMNotificationClient
{
	[PreserveSig] int OnDeviceStateChanged([MarshalAs(UnmanagedType.LPWStr)] string id, int state);
	[PreserveSig] int OnDeviceAdded([MarshalAs(UnmanagedType.LPWStr)] string id);
	[PreserveSig] int OnDeviceRemoved([MarshalAs(UnmanagedType.LPWStr)] string id);
	[PreserveSig] int OnDefaultDeviceChanged(EDataFlow flow, ERole role, [MarshalAs(UnmanagedType.LPWStr)] string? id);
	[PreserveSig] int OnPropertyValueChanged([MarshalAs(UnmanagedType.LPWStr)] string id, PropertyKey key);
}

// Nicht offiziell dokumentiert, aber seit Windows 7 stabil; damit setzt auch die Systemsteuerung das Standardgerät.
[ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")]
internal class PolicyConfigClient { }

[ComImport, Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface IPolicyConfig
{
	[PreserveSig] int GetMixFormat([MarshalAs(UnmanagedType.LPWStr)] string id, out IntPtr format);
	[PreserveSig] int GetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string id, int def, out IntPtr format);
	[PreserveSig] int ResetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string id);
	[PreserveSig] int SetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string id, IntPtr endpointFormat, IntPtr mixFormat);
	[PreserveSig] int GetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string id, int def, IntPtr defaultPeriod, IntPtr minPeriod);
	[PreserveSig] int SetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string id, IntPtr period);
	[PreserveSig] int GetShareMode([MarshalAs(UnmanagedType.LPWStr)] string id, IntPtr mode);
	[PreserveSig] int SetShareMode([MarshalAs(UnmanagedType.LPWStr)] string id, IntPtr mode);
	[PreserveSig] int GetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string id, int fxStore, IntPtr key, IntPtr value);
	[PreserveSig] int SetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string id, int fxStore, IntPtr key, IntPtr value);
	[PreserveSig] int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, ERole role);
	[PreserveSig] int SetEndpointVisibility([MarshalAs(UnmanagedType.LPWStr)] string id, int visible);
}
