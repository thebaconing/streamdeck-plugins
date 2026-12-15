import streamDeck from "@elgato/streamdeck";

import { ClockDial } from "./actions/clock-dial.js";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new ClockDial());

streamDeck.connect();
