# Fenster-Helfer: läuft dauerhaft, liest Befehle zeilenweise von stdin und antwortet je Befehl
# mit genau einer Zeile ("ok" oder "error <Meldung>"). Zeilen mit "info " gehen nur ins Log.
#
# Shell.Application.ToggleDesktop meldete aus dem Stream-Deck-Plugin-Prozess "ok", bewirkte aber nichts
# (Ursache unklar, an Job-UI-Beschränkungen liegt es nicht). Deshalb wird Win+D als echte
# Tastatureingabe per SendInput erzeugt – genau wie die Tastenkombination.
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class Fenster {
	[StructLayout(LayoutKind.Sequential)]
	struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
	[StructLayout(LayoutKind.Explicit)]
	struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public KEYBDINPUT ki; [FieldOffset(8)] MOUSEPAD pad; }
	// Platzhalter in Größe von MOUSEINPUT, damit sizeof(INPUT) dem Windows-Wert entspricht.
	[StructLayout(LayoutKind.Sequential)]
	struct MOUSEPAD { int dx; int dy; uint a; uint b; uint c; IntPtr d; }

	[DllImport("user32.dll", SetLastError = true)]
	static extern uint SendInput(uint n, INPUT[] inputs, int size);

	const ushort VK_LWIN = 0x5B, VK_D = 0x44;
	const uint KEYUP = 0x0002, EXTENDED = 0x0001;

	static INPUT Key(ushort vk, uint flags) {
		var i = new INPUT { type = 1 };
		i.ki.wVk = vk;
		i.ki.dwFlags = flags;
		return i;
	}

	/// Drückt Win+D; liefert die Anzahl der eingespeisten Ereignisse (4 = alles angekommen).
	public static uint WinD() {
		var seq = new[] { Key(VK_LWIN, EXTENDED), Key(VK_D, 0), Key(VK_D, KEYUP), Key(VK_LWIN, EXTENDED | KEYUP) };
		return SendInput((uint)seq.Length, seq, Marshal.SizeOf(typeof(INPUT)));
	}
}
"@

[Console]::Out.WriteLine('ready')

while ($null -ne ($line = [Console]::In.ReadLine())) {
	$cmd = $line.Trim()
	if ($cmd -eq 'quit') { break }
	if ($cmd -eq '') { continue }
	try {
		switch ($cmd) {
			'toggle' {
				$sent = [Fenster]::WinD()
				if ($sent -ne 4) { throw "SendInput hat nur $sent von 4 Tastenereignissen eingespeist" }
			}
			default { throw "Unbekannter Befehl: $cmd" }
		}
		[Console]::Out.WriteLine('ok')
	}
	catch {
		[Console]::Out.WriteLine('error ' + $_.Exception.Message)
	}
}
