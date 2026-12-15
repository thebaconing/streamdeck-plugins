import streamDeck from "@elgato/streamdeck";

import { DeviceDial } from "./actions/device-dial.js";
import { VolumeDial } from "./actions/volume-dial.js";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new VolumeDial());
streamDeck.actions.registerAction(new DeviceDial());

streamDeck.connect();
