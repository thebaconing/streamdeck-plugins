import streamDeck from "@elgato/streamdeck";

import { WeatherDial } from "./actions/weather-dial.js";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new WeatherDial());

streamDeck.connect();
