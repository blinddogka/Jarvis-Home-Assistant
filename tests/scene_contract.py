"""Handwritten scene specifications, without live state snapshots."""
SPOTS = ("light.hue_color_spot_1", "light.hue_color_spot_2", "light.hue_color_spot_3")
BLUE = {"state":"on", "brightness":64, "hs_color":[225,100], "effect":"stop_effect"}
MAGENTA = {"state":"on", "brightness":77, "color_mode":"hs", "hs_color":[310,100], "effect":"Solid"}
EXPECTED_SCENES = {
    "fokusz": {**{light:{"state":"on", "brightness":230, "color_mode":"color_temp",
                         "color_temp_kelvin":4500, "effect":"off"} for light in SPOTS},
               "light.tableled":{"state":"off"}, "light.shellyrgbwbedroom":{"state":"off"}},
    "pihenofeny": {**{light:{"state":"off"} for light in SPOTS},
                    "light.tableled":BLUE, "light.shellyrgbwbedroom":MAGENTA},
    "esti_hangulat": {**{light:{"state":"on", "brightness":51, "hs_color":[hue,100], "effect":"off"}
                         for light,hue in zip(SPOTS,(225,310,270))},
                      "light.tableled":BLUE, "light.shellyrgbwbedroom":MAGENTA},
}
