import streamDeck from "@elgato/streamdeck";

import { MinimizeAll } from "./actions/minimize-all.js";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new MinimizeAll());

streamDeck.connect();
