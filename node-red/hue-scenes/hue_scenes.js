/* =========================================================================
 * HA Jarvis – Hue jelenetkönyvtár (Node-RED function node)
 * Generálva: 2026-11-28 · 149 jelenet, ebből 85 a saját Hue Bridge-edről kiolvasva
 *
 * Források:
 *  - source "hue_bridge": a Bridge (192.168.1.235) v2 API palettája – lámpánkénti
 *    fényerővel és a Hue saját CCT-tartalékával (ct_fallback) a csak-fehér lámpákhoz
 *  - source "hue_gallery": Hypfer/hass-scene_presets mért xy értékei (Apache-2.0)
 *  - source "hue_bridge_custom" / "custom": saját jelenetek
 *
 * Lámpánként mindhárom színformátum ugyanabból az xy-ból számolva (HA color_util).
 * HA-hívásban MINDIG csak egy színformátum megy ki – ezt a pickColor() intézi.
 *
 * Bemenet:  msg.scene (név, id vagy régi név), msg.entities (light entity_id-k tömbje),
 *           msg.brightness (opcionális, 0–255), msg.transition (opcionális, mp)
 * Kimenet:  lámpánként egy üzenet az Action node-nak: msg.payload = { action, target, data }
 * ========================================================================= */

const SCENES = {

    /* ===== Defaults (9) ===== */
    rest: {
        name: "Rest", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Kitchen", "Living room", "Office", "Storage", "Toilet"], brightness: 89, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 89, color_temp_kelvin: 1779, xy_color: [0.561, 0.4042], hs_color: [33.645, 83.922], rgb_color: [255, 161, 41] }
        ]
    },
    relax: {
        name: "Relax", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom", "Corridor", "Kitchen", "Living room", "Office", "Storage", "Toilet"], brightness: 143, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 143, color_temp_kelvin: 2237, xy_color: [0.5019, 0.4152], hs_color: [36.568, 66.275], rgb_color: [255, 189, 86] }
        ]
    },
    read: {
        name: "Read", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom", "Corridor", "Kitchen", "Living room", "Office", "Storage", "Toilet"], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, color_temp_kelvin: 2890, xy_color: [0.4426, 0.4058], hs_color: [39.344, 47.843], rgb_color: [255, 213, 133] }
        ]
    },
    concentrate: {
        name: "Concentrate", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom", "Corridor", "Kitchen", "Living room", "Office", "Storage", "Toilet"], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, color_temp_kelvin: 4292, xy_color: [0.3691, 0.3719], hs_color: [45.0, 21.961], rgb_color: [255, 241, 199] }
        ]
    },
    energize: {
        name: "Energize", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom", "Corridor", "Kitchen", "Living room", "Office", "Storage", "Toilet"], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, color_temp_kelvin: 6410, xy_color: [0.3143, 0.3301], hs_color: [180.0, 3.137], rgb_color: [247, 255, 255] }
        ]
    },
    cool_bright: {
        name: "Cool bright", category: "Defaults", type: "white", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 255, ct_fallback: null, aliases: ["cool bright"],
        lights: [
            { brightness: 255, color_temp_kelvin: 4000, xy_color: [0.3812, 0.3794], hs_color: [44.118, 26.667], rgb_color: [255, 237, 187] }
        ]
    },
    bright: {
        name: "Bright", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom", "Living room", "Office"], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, color_temp_kelvin: 2703, xy_color: [0.4596, 0.4105], hs_color: [38.382, 53.333], rgb_color: [255, 206, 119] }
        ]
    },
    dimmed: {
        name: "Dimmed", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Living room"], brightness: 76, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 76, color_temp_kelvin: 2703, xy_color: [0.4596, 0.4105], hs_color: [38.382, 53.333], rgb_color: [255, 206, 119] }
        ]
    },
    nightlight: {
        name: "Nightlight", category: "Defaults", type: "white", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom", "Corridor", "Kitchen", "Living room", "Office", "Storage", "Toilet"], brightness: 1, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 1, color_temp_kelvin: 1779, xy_color: [0.561, 0.4042], hs_color: [33.645, 83.922], rgb_color: [255, 161, 41] }
        ]
    },

    /* ===== Refreshing (5) ===== */
    blossom: {
        name: "Blossom", category: "Refreshing", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Full Coridor", "Kitchen"], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.24, 0.2761], hs_color: [209.663, 34.902], rgb_color: [166, 211, 255] },
            { brightness: 204, xy_color: [0.2674, 0.3018], hs_color: [205.424, 23.137], rgb_color: [196, 230, 255] },
            { brightness: 204, xy_color: [0.3972, 0.4025], hs_color: [48.0, 35.294], rgb_color: [255, 237, 165] },
            { brightness: 204, xy_color: [0.4419, 0.4164], hs_color: [42.656, 50.196], rgb_color: [255, 218, 127] },
            { brightness: 204, xy_color: [0.5119, 0.4249], hs_color: [38.71, 72.941], rgb_color: [255, 189, 69] }
        ]
    },
    crocus: {
        name: "Crocus", category: "Refreshing", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen", "Living room"], brightness: 255, ct_fallback: {"color_temp_kelvin": 3226, "brightness": 204}, aliases: [],
        lights: [
            { brightness: 255, xy_color: [0.3809, 0.486], hs_color: [71.304, 54.118], rgb_color: [229, 255, 117] },
            { brightness: 204, xy_color: [0.4195, 0.4216], hs_color: [48.0, 45.098], rgb_color: [255, 232, 140] },
            { brightness: 204, xy_color: [0.4212, 0.38], hs_color: [33.75, 37.647], rgb_color: [255, 213, 159] },
            { brightness: 204, xy_color: [0.2877, 0.2519], hs_color: [252.923, 25.49], rgb_color: [204, 190, 255] },
            { brightness: 204, xy_color: [0.2194, 0.1332], hs_color: [251.757, 58.039], rgb_color: [136, 107, 255] }
        ]
    },
    precious: {
        name: "Precious", category: "Refreshing", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.3951, 0.3606], hs_color: [28.286, 27.451], rgb_color: [255, 218, 185] },
            { brightness: 204, xy_color: [0.3493, 0.209], hs_color: [293.684, 44.706], rgb_color: [243, 141, 255] },
            { brightness: 204, xy_color: [0.3904, 0.4336], hs_color: [60.0, 39.608], rgb_color: [255, 255, 154] },
            { brightness: 204, xy_color: [0.3426, 0.242], hs_color: [293.25, 31.373], rgb_color: [246, 175, 255] },
            { brightness: 204, xy_color: [0.4384, 0.3976], hs_color: [37.043, 45.098], rgb_color: [255, 211, 140] }
        ]
    },
    narcissa: {
        name: "Narcissa", category: "Refreshing", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen", "Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2404, "brightness": 229}, aliases: [],
        lights: [
            { brightness: 229, xy_color: [0.4451, 0.4556], hs_color: [51.154, 61.176], rgb_color: [255, 232, 99] },
            { brightness: 255, xy_color: [0.477, 0.4477], hs_color: [45.682, 69.02], rgb_color: [255, 213, 79] },
            { brightness: 229, xy_color: [0.485, 0.4543], hs_color: [46.421, 74.51], rgb_color: [255, 212, 65] },
            { brightness: 229, xy_color: [0.5475, 0.4151], hs_color: [36.338, 83.529], rgb_color: [255, 171, 42] },
            { brightness: 229, xy_color: [0.5916, 0.3833], hs_color: [29.464, 87.843], rgb_color: [255, 141, 31] }
        ]
    },
    baby_s_breath: {
        name: "Baby's breath", category: "Refreshing", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Full Coridor", "Kitchen"], brightness: 255, ct_fallback: null, aliases: ["BabysBreat", "BabysBreath"],
        lights: [
            { brightness: 255, xy_color: [0.3453, 0.3189], hs_color: [340.8, 9.804], rgb_color: [255, 230, 238] },
            { brightness: 255, xy_color: [0.2986, 0.2967], hs_color: [234.375, 12.549], rgb_color: [223, 226, 255] },
            { brightness: 255, xy_color: [0.2851, 0.33], hs_color: [183.333, 14.118], rgb_color: [219, 253, 255] },
            { brightness: 255, xy_color: [0.309, 0.3782], hs_color: [115.385, 15.294], rgb_color: [219, 255, 216] },
            { brightness: 255, xy_color: [0.3456, 0.3928], hs_color: [74.737, 22.353], rgb_color: [241, 255, 198] }
        ]
    },

    /* ===== Cozy (8) ===== */
    rolling_hills: {
        name: "Rolling hills", category: "Cozy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 115, ct_fallback: {"color_temp_kelvin": 2410, "brightness": 115}, aliases: [],
        lights: [
            { brightness: 115, xy_color: [0.4796, 0.3959], hs_color: [32.766, 55.294], rgb_color: [255, 191, 114] },
            { brightness: 115, xy_color: [0.5015, 0.401], hs_color: [32.658, 61.961], rgb_color: [255, 183, 97] },
            { brightness: 115, xy_color: [0.5242, 0.4027], hs_color: [32.727, 69.02], rgb_color: [255, 175, 79] },
            { brightness: 115, xy_color: [0.5529, 0.3942], hs_color: [30.466, 75.686], rgb_color: [255, 160, 62] },
            { brightness: 115, xy_color: [0.5787, 0.3787], hs_color: [26.567, 78.824], rgb_color: [255, 143, 54] }
        ]
    },
    warm_embrace: {
        name: "Warm embrace", category: "Cozy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Toilet"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 102}, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.5734, 0.327], hs_color: [7.975, 61.961], rgb_color: [255, 118, 97] },
            { brightness: 102, xy_color: [0.5826, 0.3426], hs_color: [14.22, 67.843], rgb_color: [255, 123, 82] },
            { brightness: 102, xy_color: [0.5687, 0.3667], hs_color: [22.21, 70.98], rgb_color: [255, 141, 74] },
            { brightness: 255, xy_color: [0.5508, 0.3799], hs_color: [25.955, 69.804], rgb_color: [255, 154, 77] },
            { brightness: 102, xy_color: [0.5258, 0.3976], hs_color: [31.214, 67.843], rgb_color: [255, 172, 82] }
        ]
    },
    dreamy_dusk: {
        name: "Dreamy dusk", category: "Cozy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Full Coridor", "Kitchen", "Office"], brightness: 127, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 127, xy_color: [0.5189, 0.3924], hs_color: [29.818, 64.706], rgb_color: [255, 172, 90] },
            { brightness: 127, xy_color: [0.5493, 0.3702], hs_color: [22.941, 66.667], rgb_color: [255, 150, 85] },
            { brightness: 127, xy_color: [0.5579, 0.3308], hs_color: [9.079, 59.608], rgb_color: [255, 126, 103] },
            { brightness: 127, xy_color: [0.4996, 0.293], hs_color: [349.606, 49.804], rgb_color: [255, 128, 150] },
            { brightness: 127, xy_color: [0.4416, 0.2813], hs_color: [339.252, 41.961], rgb_color: [255, 148, 185] }
        ]
    },
    honolulu: {
        name: "Honolulu", category: "Cozy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 99}, aliases: [],
        lights: [
            { brightness: 99, xy_color: [0.6364, 0.2963], hs_color: [355.895, 74.51], rgb_color: [255, 65, 78] },
            { brightness: 99, xy_color: [0.5753, 0.3275], hs_color: [8.25, 62.745], rgb_color: [255, 117, 95] },
            { brightness: 255, xy_color: [0.574, 0.3586], hs_color: [19.777, 70.196], rgb_color: [255, 135, 76] },
            { brightness: 255, xy_color: [0.5643, 0.3911], hs_color: [29.7, 78.431], rgb_color: [255, 154, 55] },
            { brightness: 99, xy_color: [0.4759, 0.4283], hs_color: [41.509, 62.353], rgb_color: [255, 206, 96] }
        ]
    },
    savanna_sunset: {
        name: "Savanna sunset", category: "Cozy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 149, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 149, xy_color: [0.4162, 0.4341], hs_color: [52.0, 47.059], rgb_color: [255, 239, 135] },
            { brightness: 149, xy_color: [0.5862, 0.3575], hs_color: [19.893, 73.333], rgb_color: [255, 130, 68] },
            { brightness: 149, xy_color: [0.644, 0.3348], hs_color: [15.963, 85.49], rgb_color: [255, 95, 37] },
            { brightness: 149, xy_color: [0.5246, 0.3864], hs_color: [27.805, 64.314], rgb_color: [255, 167, 91] },
            { brightness: 149, xy_color: [0.4801, 0.4309], hs_color: [41.707, 64.314], rgb_color: [255, 205, 91] }
        ]
    },
    golden_pond: {
        name: "Golden pond", category: "Cozy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 166, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 166, xy_color: [0.5185, 0.4637], hs_color: [47.294, 100.0], rgb_color: [255, 201, 0] },
            { brightness: 166, xy_color: [0.5658, 0.4181], hs_color: [38.824, 100.0], rgb_color: [255, 165, 0] },
            { brightness: 166, xy_color: [0.5704, 0.4011], hs_color: [33.632, 87.451], rgb_color: [255, 157, 32] },
            { brightness: 166, xy_color: [0.482, 0.4489], hs_color: [45.495, 71.373], rgb_color: [255, 211, 73] },
            { brightness: 166, xy_color: [0.496, 0.4424], hs_color: [43.492, 74.118], rgb_color: [255, 203, 66] }
        ]
    },
    ruby_glow: {
        name: "Ruby glow", category: "Cozy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 102, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.3826, 0.3117], hs_color: [346.909, 21.569], rgb_color: [255, 200, 212] },
            { brightness: 102, xy_color: [0.5321, 0.2758], hs_color: [344.129, 60.784], rgb_color: [255, 100, 141] },
            { brightness: 102, xy_color: [0.4557, 0.2951], hs_color: [347.429, 41.176], rgb_color: [255, 150, 172] },
            { brightness: 102, xy_color: [0.4189, 0.3031], hs_color: [347.407, 31.765], rgb_color: [255, 174, 191] },
            { brightness: 102, xy_color: [0.4903, 0.2839], hs_color: [345.116, 50.588], rgb_color: [255, 126, 158] }
        ]
    },
    tropical_twilight: {
        name: "Tropical twilight", category: "Cozy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 112}, aliases: [],
        lights: [
            { brightness: 112, xy_color: [0.2412, 0.1171], hs_color: [264.483, 68.235], rgb_color: [152, 81, 255] },
            { brightness: 255, xy_color: [0.3057, 0.1803], hs_color: [276.923, 50.98], rgb_color: [205, 125, 255] },
            { brightness: 255, xy_color: [0.3645, 0.2717], hs_color: [315.0, 26.667], rgb_color: [255, 187, 238] },
            { brightness: 112, xy_color: [0.4731, 0.3723], hs_color: [25.161, 48.627], rgb_color: [255, 183, 131] },
            { brightness: 255, xy_color: [0.5823, 0.3631], hs_color: [21.587, 74.118], rgb_color: [255, 134, 66] }
        ]
    },

    /* ===== Party vibes (9) ===== */
    miami: {
        name: "Miami", category: "Party vibes", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.3678, 0.1839], hs_color: [298.0, 58.824], rgb_color: [250, 105, 255] },
            { brightness: 204, xy_color: [0.154, 0.0799], hs_color: [235.0, 75.294], rgb_color: [63, 79, 255] },
            { brightness: 204, xy_color: [0.5573, 0.3226], hs_color: [5.714, 57.647], rgb_color: [255, 122, 108] },
            { brightness: 204, xy_color: [0.1561, 0.1606], hs_color: [214.639, 76.078], rgb_color: [61, 143, 255] },
            { brightness: 204, xy_color: [0.4548, 0.2433], hs_color: [327.273, 56.078], rgb_color: [255, 112, 190] }
        ]
    },
    cancun: {
        name: "Cancun", category: "Party vibes", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.5121, 0.4371], hs_color: [41.608, 78.039], rgb_color: [255, 194, 56] },
            { brightness: 204, xy_color: [0.6156, 0.2808], hs_color: [347.817, 77.255], rgb_color: [255, 58, 98] },
            { brightness: 204, xy_color: [0.6696, 0.3237], hs_color: [15.556, 95.294], rgb_color: [255, 75, 12] },
            { brightness: 204, xy_color: [0.5352, 0.2797], hs_color: [345.584, 60.392], rgb_color: [255, 101, 138] },
            { brightness: 204, xy_color: [0.6153, 0.3655], hs_color: [25.826, 90.196], rgb_color: [255, 124, 25] }
        ]
    },
    rio: {
        name: "Rio", category: "Party vibes", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.4692, 0.4536], hs_color: [47.586, 68.235], rgb_color: [255, 219, 81] },
            { brightness: 204, xy_color: [0.5353, 0.2909], hs_color: [350.483, 56.863], rgb_color: [255, 110, 133] },
            { brightness: 204, xy_color: [0.5527, 0.2686], hs_color: [341.965, 67.843], rgb_color: [255, 82, 134] },
            { brightness: 204, xy_color: [0.2588, 0.1266], hs_color: [268.421, 67.059], rgb_color: [165, 84, 255] },
            { brightness: 204, xy_color: [0.5473, 0.3735], hs_color: [24.211, 67.059], rgb_color: [255, 153, 84] }
        ]
    },
    chinatown: {
        name: "Chinatown", category: "Party vibes", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen", "Office"], brightness: 153, ct_fallback: {"color_temp_kelvin": 3257, "brightness": 153}, aliases: [],
        lights: [
            { brightness: 153, xy_color: [0.6664, 0.2982], hs_color: [357.404, 81.569], rgb_color: [255, 47, 56] },
            { brightness: 153, xy_color: [0.6362, 0.2999], hs_color: [357.742, 72.941], rgb_color: [255, 69, 76] },
            { brightness: 153, xy_color: [0.5649, 0.3275], hs_color: [7.792, 60.392], rgb_color: [255, 121, 101] },
            { brightness: 153, xy_color: [0.5685, 0.4007], hs_color: [33.151, 85.882], rgb_color: [255, 157, 36] }
        ]
    },
    ibiza: {
        name: "Ibiza", category: "Party vibes", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 125, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 125, xy_color: [0.5974, 0.36], hs_color: [21.407, 78.039], rgb_color: [255, 127, 56] },
            { brightness: 125, xy_color: [0.5286, 0.4068], hs_color: [33.77, 71.765], rgb_color: [255, 175, 72] },
            { brightness: 125, xy_color: [0.5714, 0.3806], hs_color: [26.939, 76.863], rgb_color: [255, 147, 59] },
            { brightness: 125, xy_color: [0.4376, 0.4577], hs_color: [52.848, 59.216], rgb_color: [255, 237, 104] },
            { brightness: 125, xy_color: [0.4787, 0.4495], hs_color: [45.922, 70.196], rgb_color: [255, 213, 76] }
        ]
    },
    osaka: {
        name: "Osaka", category: "Party vibes", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom", "Home", "Kitchen", "Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2703, "brightness": 92}, aliases: [],
        lights: [
            { brightness: 92, xy_color: [0.4519, 0.2677], hs_color: [335.207, 47.451], rgb_color: [255, 134, 184] },
            { brightness: 255, xy_color: [0.5551, 0.2553], hs_color: [336.947, 74.51], rgb_color: [255, 65, 138] },
            { brightness: 255, xy_color: [0.5951, 0.3087], hs_color: [0.375, 62.745], rgb_color: [255, 96, 95] },
            { brightness: 92, xy_color: [0.6222, 0.3604], hs_color: [24.416, 90.588], rgb_color: [255, 118, 24] },
            { brightness: 92, xy_color: [0.513, 0.4237], hs_color: [38.27, 72.549], rgb_color: [255, 188, 70] }
        ]
    },
    tokyo: {
        name: "Tokyo", category: "Party vibes", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen", "Office"], brightness: 120, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 120}, aliases: [],
        lights: [
            { brightness: 120, xy_color: [0.1753, 0.0585], hs_color: [260.648, 96.863], rgb_color: [93, 8, 255] },
            { brightness: 120, xy_color: [0.1562, 0.1626], hs_color: [214.021, 76.078], rgb_color: [61, 145, 255] },
            { brightness: 120, xy_color: [0.2676, 0.103], hs_color: [277.565, 90.196], rgb_color: [169, 25, 255] },
            { brightness: 120, xy_color: [0.5894, 0.2589], hs_color: [338.104, 82.745], rgb_color: [255, 44, 121] },
            { brightness: 120, xy_color: [0.5614, 0.406], hs_color: [34.404, 85.49], rgb_color: [255, 162, 37] }
        ]
    },
    motown: {
        name: "Motown", category: "Party vibes", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 136, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 136, xy_color: [0.1496, 0.2022], hs_color: [203.721, 84.314], rgb_color: [40, 170, 255] },
            { brightness: 136, xy_color: [0.1545, 0.0715], hs_color: [239.053, 74.51], rgb_color: [65, 68, 255] },
            { brightness: 136, xy_color: [0.1532, 0.0476], hs_color: [255.059, 100.0], rgb_color: [64, 0, 255] },
            { brightness: 136, xy_color: [0.1577, 0.3037], hs_color: [187.094, 79.608], rgb_color: [52, 231, 255] },
            { brightness: 136, xy_color: [0.1561, 0.1586], hs_color: [214.948, 76.078], rgb_color: [61, 142, 255] }
        ]
    },
    fairfax: {
        name: "Fairfax", category: "Party vibes", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 159, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 159, xy_color: [0.6776, 0.3015], hs_color: [0.283, 83.137], rgb_color: [255, 44, 43] },
            { brightness: 159, xy_color: [0.1935, 0.2353], hs_color: [209.143, 54.902], rgb_color: [115, 187, 255] },
            { brightness: 159, xy_color: [0.613, 0.3132], hs_color: [3.468, 67.843], rgb_color: [255, 92, 82] },
            { brightness: 159, xy_color: [0.1583, 0.2465], hs_color: [198.061, 76.863], rgb_color: [59, 196, 255] },
            { brightness: 159, xy_color: [0.4818, 0.321], hs_color: [2.264, 41.569], rgb_color: [255, 153, 149] }
        ]
    },

    /* ===== Serenity (6) ===== */
    galaxy: {
        name: "Galaxy", category: "Serenity", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 64}, aliases: [],
        lights: [
            { brightness: 64, xy_color: [0.5351, 0.3287], hs_color: [7.391, 54.118], rgb_color: [255, 134, 117] },
            { brightness: 64, xy_color: [0.4844, 0.2608], hs_color: [335.833, 56.471], rgb_color: [255, 111, 169] },
            { brightness: 255, xy_color: [0.486, 0.28], hs_color: [342.923, 50.98], rgb_color: [255, 125, 162] },
            { brightness: 64, xy_color: [0.4412, 0.279], hs_color: [338.333, 42.353], rgb_color: [255, 147, 186] },
            { brightness: 64, xy_color: [0.3502, 0.1943], hs_color: [293.077, 50.98], rgb_color: [240, 125, 255] }
        ]
    },
    starlight: {
        name: "Starlight", category: "Serenity", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 62, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 62, xy_color: [0.4387, 0.3739], hs_color: [28.269, 40.784], rgb_color: [255, 200, 151] },
            { brightness: 62, xy_color: [0.3133, 0.2061], hs_color: [277.57, 41.961], rgb_color: [215, 148, 255] },
            { brightness: 62, xy_color: [0.2213, 0.1346], hs_color: [251.837, 57.647], rgb_color: [137, 108, 255] },
            { brightness: 62, xy_color: [0.3787, 0.2792], hs_color: [325.0, 28.235], rgb_color: [255, 183, 225] },
            { brightness: 62, xy_color: [0.4228, 0.3349], hs_color: [9.231, 30.588], rgb_color: [255, 189, 177] }
        ]
    },
    blood_moon: {
        name: "Blood moon", category: "Serenity", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Office", "Storage"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2597, "brightness": 51}, aliases: [],
        lights: [
            { brightness: 51, xy_color: [0.4651, 0.3463], hs_color: [15.0, 42.353], rgb_color: [255, 174, 147] },
            { brightness: 51, xy_color: [0.3918, 0.2958], hs_color: [337.714, 27.451], rgb_color: [255, 185, 211] },
            { brightness: 255, xy_color: [0.3056, 0.2374], hs_color: [270.38, 30.98], rgb_color: [216, 176, 255] },
            { brightness: 51, xy_color: [0.1803, 0.1298], hs_color: [233.121, 61.569], rgb_color: [98, 116, 255] },
            { brightness: 51, xy_color: [0.1596, 0.0684], hs_color: [244.0, 76.471], rgb_color: [73, 60, 255] }
        ]
    },
    arctic_aurora: {
        name: "Arctic aurora", category: "Serenity", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 255, ct_fallback: {"color_temp_kelvin": 3497, "brightness": 66}, aliases: [],
        lights: [
            { brightness: 66, xy_color: [0.2072, 0.4525], hs_color: [151.25, 56.471], rgb_color: [111, 255, 186] },
            { brightness: 255, xy_color: [0.2353, 0.3868], hs_color: [159.208, 39.608], rgb_color: [154, 255, 220] },
            { brightness: 255, xy_color: [0.1868, 0.3348], hs_color: [181.233, 57.255], rgb_color: [109, 252, 255] },
            { brightness: 66, xy_color: [0.1581, 0.1508], hs_color: [217.46, 74.118], rgb_color: [66, 137, 255] },
            { brightness: 66, xy_color: [0.1541, 0.0844], hs_color: [233.75, 75.294], rgb_color: [63, 83, 255] }
        ]
    },
    moonlight: {
        name: "Moonlight", category: "Serenity", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 52, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 52, xy_color: [0.2108, 0.2047], hs_color: [223.902, 48.235], rgb_color: [132, 165, 255] },
            { brightness: 52, xy_color: [0.1532, 0.0476], hs_color: [255.059, 100.0], rgb_color: [64, 0, 255] },
            { brightness: 52, xy_color: [0.3557, 0.3352], hs_color: [15.484, 12.157], rgb_color: [255, 232, 224] },
            { brightness: 52, xy_color: [0.1725, 0.1532], hs_color: [223.114, 65.49], rgb_color: [88, 135, 255] },
            { brightness: 52, xy_color: [0.1547, 0.1074], hs_color: [226.632, 75.686], rgb_color: [62, 105, 255] }
        ]
    },
    nebula: {
        name: "Nebula", category: "Serenity", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 3497, "brightness": 61}, aliases: [],
        lights: [
            { brightness: 61, xy_color: [0.3743, 0.2727], hs_color: [320.27, 29.02], rgb_color: [255, 181, 230] },
            { brightness: 61, xy_color: [0.3161, 0.2306], hs_color: [276.977, 33.725], rgb_color: [222, 169, 255] },
            { brightness: 255, xy_color: [0.2312, 0.2044], hs_color: [234.231, 40.784], rgb_color: [151, 161, 255] },
            { brightness: 255, xy_color: [0.2704, 0.1712], hs_color: [263.906, 50.196], rgb_color: [178, 127, 255] },
            { brightness: 61, xy_color: [0.1911, 0.0673], hs_color: [262.564, 91.765], rgb_color: [109, 21, 255] }
        ]
    },

    /* ===== Dreamy (9) ===== */
    still_waters: {
        name: "Still waters", category: "Dreamy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 174, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 174, xy_color: [0.4247, 0.3033], hs_color: [348.571, 32.941], rgb_color: [255, 171, 187] },
            { brightness: 174, xy_color: [0.3115, 0.2261], hs_color: [275.056, 34.902], rgb_color: [218, 166, 255] },
            { brightness: 174, xy_color: [0.2481, 0.1608], hs_color: [256.947, 51.373], rgb_color: [161, 124, 255] },
            { brightness: 174, xy_color: [0.3409, 0.2472], hs_color: [292.8, 29.412], rgb_color: [246, 180, 255] },
            { brightness: 174, xy_color: [0.3984, 0.3182], hs_color: [355.082, 23.922], rgb_color: [255, 194, 199] }
        ]
    },
    adrift: {
        name: "Adrift", category: "Dreamy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 166, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 166, xy_color: [0.1547, 0.1045], hs_color: [227.812, 75.294], rgb_color: [63, 102, 255] },
            { brightness: 166, xy_color: [0.2044, 0.164], hs_color: [234.046, 51.373], rgb_color: [124, 137, 255] },
            { brightness: 166, xy_color: [0.4802, 0.3112], hs_color: [357.196, 41.961], rgb_color: [255, 148, 153] },
            { brightness: 166, xy_color: [0.1743, 0.1333], hs_color: [229.39, 64.314], rgb_color: [91, 120, 255] },
            { brightness: 166, xy_color: [0.2789, 0.2025], hs_color: [261.553, 40.392], rgb_color: [189, 152, 255] }
        ]
    },
    pensive: {
        name: "Pensive", category: "Dreamy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Full Coridor", "Kitchen"], brightness: 143, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 143, xy_color: [0.5413, 0.3873], hs_color: [28.136, 69.412], rgb_color: [255, 161, 78] },
            { brightness: 143, xy_color: [0.5561, 0.3443], hs_color: [14.43, 61.961], rgb_color: [255, 135, 97] },
            { brightness: 143, xy_color: [0.4918, 0.3272], hs_color: [5.789, 44.706], rgb_color: [255, 152, 141] },
            { brightness: 143, xy_color: [0.3664, 0.2621], hs_color: [312.632, 29.804], rgb_color: [255, 179, 239] },
            { brightness: 143, xy_color: [0.2329, 0.1662], hs_color: [248.293, 48.235], rgb_color: [149, 132, 255] }
        ]
    },
    majestic_morning: {
        name: "Majestic morning", category: "Dreamy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home"], brightness: 145, ct_fallback: {"color_temp_kelvin": 3086, "brightness": 145}, aliases: [],
        lights: [
            { brightness: 145, xy_color: [0.3979, 0.413], hs_color: [51.158, 37.255], rgb_color: [255, 241, 160] },
            { brightness: 145, xy_color: [0.4741, 0.43], hs_color: [41.887, 62.353], rgb_color: [255, 207, 96] },
            { brightness: 145, xy_color: [0.4659, 0.3561], hs_color: [19.286, 43.922], rgb_color: [255, 179, 143] },
            { brightness: 145, xy_color: [0.5471, 0.3588], hs_color: [19.379, 63.137], rgb_color: [255, 146, 94] },
            { brightness: 145, xy_color: [0.1879, 0.0644], hs_color: [263.51, 96.078], rgb_color: [106, 10, 255] }
        ]
    },
    sundown: {
        name: "Sundown", category: "Dreamy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 129, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 129, xy_color: [0.2459, 0.2693], hs_color: [215.0, 32.941], rgb_color: [171, 206, 255] },
            { brightness: 129, xy_color: [0.555, 0.3606], hs_color: [19.76, 65.49], rgb_color: [255, 143, 88] },
            { brightness: 129, xy_color: [0.192, 0.1686], hs_color: [227.083, 56.471], rgb_color: [111, 142, 255] },
            { brightness: 129, xy_color: [0.5948, 0.3442], hs_color: [15.738, 71.765], rgb_color: [255, 120, 72] },
            { brightness: 129, xy_color: [0.4848, 0.3887], hs_color: [30.0, 54.902], rgb_color: [255, 185, 115] }
        ]
    },
    blue_lagoon: {
        name: "Blue lagoon", category: "Dreamy", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2674, "brightness": 127}, aliases: [],
        lights: [
            { brightness: 127, xy_color: [0.1623, 0.3254], hs_color: [183.125, 75.294], rgb_color: [63, 245, 255] },
            { brightness: 127, xy_color: [0.24, 0.3475], hs_color: [173.647, 33.333], rgb_color: [170, 255, 246] },
            { brightness: 127, xy_color: [0.304, 0.3777], hs_color: [121.538, 15.294], rgb_color: [216, 255, 217] },
            { brightness: 127, xy_color: [0.3962, 0.4341], hs_color: [57.714, 41.176], rgb_color: [255, 251, 150] },
            { brightness: 255, xy_color: [0.4655, 0.3618], hs_color: [21.913, 45.098], rgb_color: [255, 182, 140] }
        ]
    },
    palm_beach: {
        name: "Palm Beach", category: "Dreamy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 97, ct_fallback: null, aliases: ["Palm beach"],
        lights: [
            { brightness: 97, xy_color: [0.5691, 0.3512], hs_color: [16.941, 66.667], rgb_color: [255, 133, 85] },
            { brightness: 97, xy_color: [0.4824, 0.3325], hs_color: [8.108, 43.529], rgb_color: [255, 159, 144] },
            { brightness: 97, xy_color: [0.3888, 0.2997], hs_color: [340.0, 25.882], rgb_color: [255, 189, 211] },
            { brightness: 97, xy_color: [0.2576, 0.3185], hs_color: [190.909, 25.882], rgb_color: [189, 243, 255] },
            { brightness: 97, xy_color: [0.2007, 0.3418], hs_color: [179.055, 49.804], rgb_color: [128, 255, 253] }
        ]
    },
    lake_placid: {
        name: "Lake Placid", category: "Dreamy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 77, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 77, xy_color: [0.4216, 0.3347], hs_color: [9.351, 30.196], rgb_color: [255, 190, 178] },
            { brightness: 77, xy_color: [0.5135, 0.348], hs_color: [15.441, 53.333], rgb_color: [255, 154, 119] },
            { brightness: 77, xy_color: [0.4656, 0.3479], hs_color: [15.963, 42.745], rgb_color: [255, 175, 146] },
            { brightness: 77, xy_color: [0.2444, 0.253], hs_color: [220.909, 34.51], rgb_color: [167, 195, 255] },
            { brightness: 77, xy_color: [0.194, 0.1927], hs_color: [220.851, 55.294], rgb_color: [114, 159, 255] }
        ]
    },
    november_haze: {
        name: "November haze", category: "Dreamy", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 141, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 141, xy_color: [0.242, 0.1755], hs_color: [250.169, 46.275], rgb_color: [157, 137, 255] },
            { brightness: 141, xy_color: [0.518, 0.41], hs_color: [34.576, 69.412], rgb_color: [255, 180, 78] },
            { brightness: 141, xy_color: [0.5182, 0.3734], hs_color: [24.079, 59.608], rgb_color: [255, 164, 103] },
            { brightness: 141, xy_color: [0.5393, 0.3518], hs_color: [16.579, 59.608], rgb_color: [255, 145, 103] },
            { brightness: 141, xy_color: [0.4575, 0.4031], hs_color: [36.462, 50.98], rgb_color: [255, 204, 125] }
        ]
    },

    /* ===== Peaceful (8) ===== */
    mountain_breeze: {
        name: "Mountain breeze", category: "Peaceful", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Kitchen"], brightness: 153, ct_fallback: {"color_temp_kelvin": 4000, "brightness": 153}, aliases: [],
        lights: [
            { brightness: 153, xy_color: [0.2238, 0.2028], hs_color: [230.811, 43.529], rgb_color: [144, 161, 255] },
            { brightness: 153, xy_color: [0.2361, 0.2152], hs_color: [232.121, 38.824], rgb_color: [156, 169, 255] },
            { brightness: 153, xy_color: [0.2557, 0.2325], hs_color: [236.296, 31.765], rgb_color: [174, 179, 255] },
            { brightness: 153, xy_color: [0.3836, 0.3413], hs_color: [17.455, 21.569], rgb_color: [255, 216, 200] },
            { brightness: 153, xy_color: [0.4271, 0.4073], hs_color: [42.478, 44.314], rgb_color: [255, 222, 142] }
        ]
    },
    lake_mist: {
        name: "Lake mist", category: "Peaceful", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 166, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 166, xy_color: [0.248, 0.2567], hs_color: [221.429, 32.941], rgb_color: [171, 197, 255] },
            { brightness: 166, xy_color: [0.3835, 0.3261], hs_color: [2.449, 19.216], rgb_color: [255, 208, 206] },
            { brightness: 166, xy_color: [0.4237, 0.3449], hs_color: [15.366, 32.157], rgb_color: [255, 194, 173] },
            { brightness: 166, xy_color: [0.4082, 0.3661], hs_color: [28.889, 31.765], rgb_color: [255, 213, 174] },
            { brightness: 166, xy_color: [0.2263, 0.2095], hs_color: [229.444, 42.353], rgb_color: [147, 166, 255] }
        ]
    },
    ocean_dawn: {
        name: "Ocean dawn", category: "Peaceful", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 255, ct_fallback: {"color_temp_kelvin": 3704, "brightness": 214}, aliases: [],
        lights: [
            { brightness: 255, xy_color: [0.431, 0.3946], hs_color: [37.431, 42.745], rgb_color: [255, 214, 146] },
            { brightness: 255, xy_color: [0.4427, 0.3738], hs_color: [28.037, 41.961], rgb_color: [255, 198, 148] },
            { brightness: 214, xy_color: [0.4143, 0.3548], hs_color: [22.222, 31.765], rgb_color: [255, 204, 174] },
            { brightness: 214, xy_color: [0.3688, 0.3106], hs_color: [343.043, 18.039], rgb_color: [255, 209, 222] },
            { brightness: 214, xy_color: [0.2847, 0.2449], hs_color: [252.857, 27.451], rgb_color: [200, 185, 255] }
        ]
    },
    frosty_dawn: {
        name: "Frosty dawn", category: "Peaceful", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Living room"], brightness: 204, ct_fallback: {"color_temp_kelvin": 3195, "brightness": 204}, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.387, 0.4328], hs_color: [61.212, 38.824], rgb_color: [253, 255, 156] },
            { brightness: 204, xy_color: [0.4013, 0.4172], hs_color: [51.6, 39.216], rgb_color: [255, 241, 155] },
            { brightness: 204, xy_color: [0.4221, 0.386], hs_color: [35.758, 38.824], rgb_color: [255, 215, 156] },
            { brightness: 204, xy_color: [0.439, 0.3782], hs_color: [30.0, 41.569], rgb_color: [255, 202, 149] },
            { brightness: 204, xy_color: [0.4675, 0.3769], hs_color: [27.317, 48.235], rgb_color: [255, 188, 132] }
        ]
    },
    sunday_morning: {
        name: "Sunday morning", category: "Peaceful", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 174, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 174, xy_color: [0.3754, 0.3602], hs_color: [34.286, 21.961], rgb_color: [255, 231, 199] },
            { brightness: 174, xy_color: [0.4258, 0.4104], hs_color: [43.54, 44.314], rgb_color: [255, 224, 142] },
            { brightness: 174, xy_color: [0.4313, 0.4348], hs_color: [49.008, 51.373], rgb_color: [255, 231, 124] },
            { brightness: 174, xy_color: [0.3659, 0.4529], hs_color: [73.458, 41.961], rgb_color: [231, 255, 148] },
            { brightness: 174, xy_color: [0.403, 0.382], hs_color: [38.118, 33.333], rgb_color: [255, 224, 170] }
        ]
    },
    emerald_isle: {
        name: "Emerald isle", category: "Peaceful", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 192, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 192, xy_color: [0.4648, 0.4254], hs_color: [41.879, 58.431], rgb_color: [255, 210, 106] },
            { brightness: 192, xy_color: [0.3924, 0.4132], hs_color: [53.478, 36.078], rgb_color: [255, 245, 163] },
            { brightness: 192, xy_color: [0.2709, 0.3235], hs_color: [189.231, 20.392], rgb_color: [203, 247, 255] },
            { brightness: 192, xy_color: [0.255, 0.4176], hs_color: [142.826, 36.078], rgb_color: [163, 255, 198] },
            { brightness: 192, xy_color: [0.3134, 0.4131], hs_color: [101.538, 25.49], rgb_color: [210, 255, 190] }
        ]
    },
    spring_blossom: {
        name: "Spring blossom", category: "Peaceful", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 154, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 154, xy_color: [0.3517, 0.3154], hs_color: [339.375, 12.549], rgb_color: [255, 223, 234] },
            { brightness: 154, xy_color: [0.3744, 0.2692], hs_color: [318.947, 29.804], rgb_color: [255, 179, 231] },
            { brightness: 154, xy_color: [0.359, 0.2925], hs_color: [322.353, 20.0], rgb_color: [255, 204, 236] },
            { brightness: 154, xy_color: [0.514, 0.3338], hs_color: [9.302, 50.588], rgb_color: [255, 146, 126] },
            { brightness: 154, xy_color: [0.4435, 0.2537], hs_color: [329.062, 50.196], rgb_color: [255, 127, 193] }
        ]
    },
    sailing_away: {
        name: "Sailing away", category: "Peaceful", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 211, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 211, xy_color: [0.4081, 0.3467], hs_color: [18.082, 28.627], rgb_color: [255, 204, 182] },
            { brightness: 211, xy_color: [0.3819, 0.3588], hs_color: [31.0, 23.529], rgb_color: [255, 226, 195] },
            { brightness: 211, xy_color: [0.3941, 0.3585], hs_color: [27.826, 27.059], rgb_color: [255, 218, 186] },
            { brightness: 211, xy_color: [0.2896, 0.3114], hs_color: [207.568, 14.51], rgb_color: [218, 238, 255] },
            { brightness: 211, xy_color: [0.3603, 0.358], hs_color: [39.545, 17.255], rgb_color: [255, 240, 211] }
        ]
    },

    /* ===== Sunrise (5) ===== */
    beginnings: {
        name: "Beginnings", category: "Sunrise", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 52, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 52, xy_color: [0.1587, 0.1368], hs_color: [221.07, 73.333], rgb_color: [68, 127, 255] },
            { brightness: 52, xy_color: [0.3537, 0.2546], hs_color: [302.5, 28.235], rgb_color: [255, 183, 252] },
            { brightness: 52, xy_color: [0.1914, 0.1543], hs_color: [230.897, 56.863], rgb_color: [110, 132, 255] },
            { brightness: 52, xy_color: [0.1652, 0.1455], hs_color: [222.034, 69.412], rgb_color: [78, 131, 255] },
            { brightness: 52, xy_color: [0.2726, 0.2045], hs_color: [257.4, 39.216], rgb_color: [184, 155, 255] }
        ]
    },
    first_light: {
        name: "First light", category: "Sunrise", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 75}, aliases: [],
        lights: [
            { brightness: 75, xy_color: [0.1649, 0.1783], hs_color: [213.855, 70.196], rgb_color: [76, 154, 255] },
            { brightness: 255, xy_color: [0.2128, 0.1835], hs_color: [231.707, 48.235], rgb_color: [132, 149, 255] },
            { brightness: 75, xy_color: [0.3135, 0.2404], hs_color: [274.286, 30.196], rgb_color: [222, 178, 255] },
            { brightness: 75, xy_color: [0.4134, 0.2962], hs_color: [342.439, 32.157], rgb_color: [255, 173, 197] },
            { brightness: 75, xy_color: [0.5373, 0.4003], hs_color: [32.108, 72.549], rgb_color: [255, 169, 70] }
        ]
    },
    horizon: {
        name: "Horizon", category: "Sunrise", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 129, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 129, xy_color: [0.1731, 0.1978], hs_color: [212.335, 65.49], rgb_color: [88, 165, 255] },
            { brightness: 129, xy_color: [0.5182, 0.4136], hs_color: [35.801, 70.98], rgb_color: [255, 182, 74] },
            { brightness: 129, xy_color: [0.2779, 0.2188], hs_color: [257.333, 35.294], rgb_color: [191, 165, 255] },
            { brightness: 129, xy_color: [0.1811, 0.1979], hs_color: [215.0, 61.176], rgb_color: [99, 164, 255] },
            { brightness: 129, xy_color: [0.5247, 0.3877], hs_color: [28.364, 64.706], rgb_color: [255, 168, 90] }
        ]
    },
    valley_dawn: {
        name: "Valley dawn", category: "Sunrise", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Bathroom"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2203, "brightness": 178}, aliases: [],
        lights: [
            { brightness: 178, xy_color: [0.494, 0.4139], hs_color: [36.667, 63.529], rgb_color: [255, 192, 93] },
            { brightness: 178, xy_color: [0.4996, 0.4026], hs_color: [33.418, 61.961], rgb_color: [255, 185, 97] },
            { brightness: 178, xy_color: [0.3926, 0.3226], hs_color: [358.909, 21.569], rgb_color: [255, 200, 201] },
            { brightness: 178, xy_color: [0.2195, 0.2166], hs_color: [223.684, 44.706], rgb_color: [141, 172, 255] },
            { brightness: 255, xy_color: [0.1857, 0.2151], hs_color: [212.4, 58.824], rgb_color: [105, 174, 255] }
        ]
    },
    sunflare: {
        name: "Sunflare", category: "Sunrise", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.2031, 0.2342], hs_color: [212.308, 50.98], rgb_color: [125, 185, 255] },
            { brightness: 204, xy_color: [0.481, 0.4134], hs_color: [37.5, 59.608], rgb_color: [255, 198, 103] },
            { brightness: 204, xy_color: [0.4448, 0.3857], hs_color: [32.389, 44.314], rgb_color: [255, 203, 142] },
            { brightness: 204, xy_color: [0.2556, 0.2539], hs_color: [226.923, 30.588], rgb_color: [177, 194, 255] },
            { brightness: 204, xy_color: [0.4967, 0.414], hs_color: [36.585, 64.314], rgb_color: [255, 191, 91] }
        ]
    },

    /* ===== Luxurious (4) ===== */
    emerald_flutter: {
        name: "Emerald flutter", category: "Luxurious", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 102, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.2099, 0.344], hs_color: [177.931, 45.49], rgb_color: [139, 255, 251] },
            { brightness: 102, xy_color: [0.1695, 0.3125], hs_color: [186.514, 68.627], rgb_color: [80, 236, 255] },
            { brightness: 102, xy_color: [0.319, 0.3996], hs_color: [97.895, 22.353], rgb_color: [219, 255, 198] },
            { brightness: 102, xy_color: [0.1593, 0.25], hs_color: [197.629, 76.078], rgb_color: [61, 198, 255] },
            { brightness: 102, xy_color: [0.1569, 0.1897], hs_color: [208.763, 76.078], rgb_color: [61, 162, 255] }
        ]
    },
    memento: {
        name: "Memento", category: "Luxurious", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2058, "brightness": 102}, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.1671, 0.0853], hs_color: [241.364, 69.02], rgb_color: [83, 79, 255] },
            { brightness: 102, xy_color: [0.1824, 0.0807], hs_color: [251.309, 74.902], rgb_color: [100, 64, 255] },
            { brightness: 102, xy_color: [0.1554, 0.0996], hs_color: [229.319, 74.902], rgb_color: [64, 98, 255] },
            { brightness: 102, xy_color: [0.1729, 0.146], hs_color: [225.181, 65.098], rgb_color: [89, 130, 255] },
            { brightness: 255, xy_color: [0.4974, 0.4535], hs_color: [45.588, 80.0], rgb_color: [255, 206, 51] }
        ]
    },
    resplendent: {
        name: "Resplendent", category: "Luxurious", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 76, ct_fallback: {"color_temp_kelvin": 2203, "brightness": 76}, aliases: [],
        lights: [
            { brightness: 76, xy_color: [0.5124, 0.3609], hs_color: [20.0, 55.294], rgb_color: [255, 161, 114] },
            { brightness: 76, xy_color: [0.4661, 0.2915], hs_color: [346.607, 43.922], rgb_color: [255, 143, 168] },
            { brightness: 76, xy_color: [0.4105, 0.2205], hs_color: [314.453, 53.725], rgb_color: [255, 118, 222] },
            { brightness: 76, xy_color: [0.3223, 0.1916], hs_color: [282.581, 48.627], rgb_color: [219, 131, 255] },
            { brightness: 76, xy_color: [0.2392, 0.125], hs_color: [261.951, 64.314], rgb_color: [151, 91, 255] }
        ]
    },
    scarlet_dream: {
        name: "Scarlet dream", category: "Luxurious", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 77, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 77, xy_color: [0.4059, 0.2562], hs_color: [323.654, 40.784], rgb_color: [255, 151, 214] },
            { brightness: 77, xy_color: [0.5652, 0.3006], hs_color: [355.658, 59.608], rgb_color: [255, 103, 114] },
            { brightness: 77, xy_color: [0.5177, 0.269], hs_color: [340.909, 60.392], rgb_color: [255, 101, 150] },
            { brightness: 77, xy_color: [0.5829, 0.3333], hs_color: [10.778, 65.49], rgb_color: [255, 118, 88] },
            { brightness: 77, xy_color: [0.4585, 0.2636], hs_color: [334.219, 50.196], rgb_color: [255, 127, 182] }
        ]
    },

    /* ===== Pure (8) ===== */
    amethyst_valley: {
        name: "Amethyst valley", category: "Pure", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Kitchen"], brightness: 240, ct_fallback: {"color_temp_kelvin": 4854, "brightness": 240}, aliases: [],
        lights: [
            { brightness: 240, xy_color: [0.2977, 0.2444], hs_color: [263.333, 28.235], rgb_color: [211, 183, 255] },
            { brightness: 240, xy_color: [0.2883, 0.2235], hs_color: [261.818, 34.51], rgb_color: [199, 167, 255] },
            { brightness: 240, xy_color: [0.2752, 0.2042], hs_color: [259.01, 39.608], rgb_color: [186, 154, 255] },
            { brightness: 240, xy_color: [0.25, 0.1781], hs_color: [253.333, 45.882], rgb_color: [164, 138, 255] },
            { brightness: 240, xy_color: [0.2278, 0.1424], hs_color: [252.676, 55.686], rgb_color: [143, 113, 255] }
        ]
    },
    misty_ridge: {
        name: "Misty ridge", category: "Pure", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.3441, 0.3135], hs_color: [331.111, 10.588], rgb_color: [255, 228, 241] },
            { brightness: 204, xy_color: [0.4125, 0.3328], hs_color: [8.451, 27.843], rgb_color: [255, 194, 184] },
            { brightness: 204, xy_color: [0.3793, 0.3219], hs_color: [357.447, 18.431], rgb_color: [255, 208, 210] },
            { brightness: 204, xy_color: [0.3648, 0.3209], hs_color: [352.105, 14.902], rgb_color: [255, 217, 222] },
            { brightness: 204, xy_color: [0.3955, 0.3272], hs_color: [4.138, 22.745], rgb_color: [255, 201, 197] }
        ]
    },
    hazy_days: {
        name: "Hazy days", category: "Pure", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 222, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 222, xy_color: [0.4228, 0.4112], hs_color: [44.464, 43.922], rgb_color: [255, 226, 143] },
            { brightness: 222, xy_color: [0.4832, 0.4251], hs_color: [40.0, 63.529], rgb_color: [255, 201, 93] },
            { brightness: 222, xy_color: [0.4451, 0.4199], hs_color: [42.727, 51.765], rgb_color: [255, 217, 123] },
            { brightness: 222, xy_color: [0.4981, 0.4249], hs_color: [39.31, 68.235], rgb_color: [255, 195, 81] },
            { brightness: 222, xy_color: [0.4625, 0.4217], hs_color: [41.379, 56.863], rgb_color: [255, 210, 110] }
        ]
    },
    midsummer_sun: {
        name: "Midsummer sun", category: "Pure", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 252, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 252, xy_color: [0.4134, 0.4353], hs_color: [52.881, 46.275], rgb_color: [255, 241, 137] },
            { brightness: 252, xy_color: [0.4351, 0.4367], hs_color: [48.889, 52.941], rgb_color: [255, 230, 120] },
            { brightness: 252, xy_color: [0.5247, 0.4185], hs_color: [36.754, 74.902], rgb_color: [255, 181, 64] },
            { brightness: 252, xy_color: [0.4532, 0.4353], hs_color: [45.714, 57.647], rgb_color: [255, 220, 108] },
            { brightness: 252, xy_color: [0.4849, 0.4339], hs_color: [42.105, 67.059], rgb_color: [255, 204, 84] }
        ]
    },
    autumn_gold: {
        name: "Autumn gold", category: "Pure", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 204, ct_fallback: {"color_temp_kelvin": 2725, "brightness": 204}, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.4714, 0.3964], hs_color: [33.529, 53.333], rgb_color: [255, 195, 119] },
            { brightness: 204, xy_color: [0.4636, 0.4073], hs_color: [37.226, 53.725], rgb_color: [255, 203, 118] },
            { brightness: 204, xy_color: [0.4427, 0.4017], hs_color: [38.0, 47.059], rgb_color: [255, 211, 135] },
            { brightness: 204, xy_color: [0.4436, 0.4271], hs_color: [44.889, 52.941], rgb_color: [255, 221, 120] },
            { brightness: 204, xy_color: [0.457, 0.4406], hs_color: [46.364, 60.392], rgb_color: [255, 220, 101] }
        ]
    },
    spring_lake: {
        name: "Spring lake", category: "Pure", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 242, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 242, xy_color: [0.3348, 0.3611], hs_color: [74.0, 11.765], rgb_color: [248, 255, 225] },
            { brightness: 242, xy_color: [0.3351, 0.425], hs_color: [86.154, 30.588], rgb_color: [221, 255, 177] },
            { brightness: 242, xy_color: [0.339, 0.4042], hs_color: [81.562, 25.098], rgb_color: [232, 255, 191] },
            { brightness: 242, xy_color: [0.3308, 0.3798], hs_color: [85.909, 17.255], rgb_color: [236, 255, 211] },
            { brightness: 242, xy_color: [0.3414, 0.3868], hs_color: [76.471, 20.0], rgb_color: [241, 255, 204] }
        ]
    },
    winter_mountain: {
        name: "Winter mountain", category: "Pure", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 225, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 225, xy_color: [0.293, 0.3236], hs_color: [194.0, 11.765], rgb_color: [225, 248, 255] },
            { brightness: 225, xy_color: [0.2484, 0.3089], hs_color: [195.789, 29.804], rgb_color: [179, 235, 255] },
            { brightness: 225, xy_color: [0.252, 0.3108], hs_color: [195.0, 28.235], rgb_color: [183, 237, 255] },
            { brightness: 225, xy_color: [0.273, 0.3175], hs_color: [195.294, 20.0], rgb_color: [204, 242, 255] },
            { brightness: 225, xy_color: [0.2376, 0.3042], hs_color: [195.682, 34.51], rgb_color: [167, 232, 255] }
        ]
    },
    midwinter: {
        name: "Midwinter", category: "Pure", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 227, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 227, xy_color: [0.2636, 0.2755], hs_color: [219.706, 26.667], rgb_color: [187, 210, 255] },
            { brightness: 227, xy_color: [0.2221, 0.2196], hs_color: [223.929, 43.922], rgb_color: [143, 173, 255] },
            { brightness: 227, xy_color: [0.2636, 0.2508], hs_color: [233.239, 27.843], rgb_color: [184, 192, 255] },
            { brightness: 227, xy_color: [0.2377, 0.2547], hs_color: [217.66, 36.863], rgb_color: [161, 196, 255] },
            { brightness: 227, xy_color: [0.2091, 0.1898], hs_color: [228.095, 49.412], rgb_color: [129, 154, 255] }
        ]
    },

    /* ===== Lush (8) ===== */
    amber_bloom: {
        name: "Amber bloom", category: "Lush", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Full Coridor", "Kitchen"], brightness: 204, ct_fallback: null, aliases: ["AmberBloom"],
        lights: [
            { brightness: 204, xy_color: [0.6178, 0.3413], hs_color: [15.758, 77.647], rgb_color: [255, 109, 57] },
            { brightness: 204, xy_color: [0.5946, 0.3811], hs_color: [29.067, 88.235], rgb_color: [255, 139, 30] },
            { brightness: 204, xy_color: [0.5717, 0.3983], hs_color: [32.727, 86.275], rgb_color: [255, 155, 35] },
            { brightness: 204, xy_color: [0.5341, 0.3975], hs_color: [31.333, 70.588], rgb_color: [255, 169, 75] },
            { brightness: 204, xy_color: [0.4934, 0.3675], hs_color: [22.836, 52.549], rgb_color: [255, 172, 121] }
        ]
    },
    lily: {
        name: "Lily", category: "Lush", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.5793, 0.392], hs_color: [31.091, 86.275], rgb_color: [255, 149, 35] },
            { brightness: 204, xy_color: [0.5099, 0.2918], hs_color: [349.624, 52.157], rgb_color: [255, 122, 145] },
            { brightness: 204, xy_color: [0.5705, 0.272], hs_color: [343.911, 70.196], rgb_color: [255, 76, 124] },
            { brightness: 204, xy_color: [0.4703, 0.3501], hs_color: [16.607, 43.922], rgb_color: [255, 174, 143] },
            { brightness: 204, xy_color: [0.5407, 0.4008], hs_color: [32.234, 73.725], rgb_color: [255, 168, 67] }
        ]
    },
    painted_sky: {
        name: "Painted sky", category: "Lush", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.391, 0.251], hs_color: [318.182, 38.824], rgb_color: [255, 156, 225] },
            { brightness: 204, xy_color: [0.2214, 0.1211], hs_color: [256.025, 63.137], rgb_color: [137, 94, 255] },
            { brightness: 204, xy_color: [0.4707, 0.3508], hs_color: [16.991, 44.314], rgb_color: [255, 174, 142] },
            { brightness: 204, xy_color: [0.6206, 0.3615], hs_color: [24.935, 90.588], rgb_color: [255, 120, 24] },
            { brightness: 204, xy_color: [0.3106, 0.1839], hs_color: [278.438, 50.196], rgb_color: [209, 127, 255] }
        ]
    },
    winter_beauty: {
        name: "Winter beauty", category: "Lush", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.4216, 0.4437], hs_color: [53.023, 50.588], rgb_color: [255, 240, 126] },
            { brightness: 204, xy_color: [0.3281, 0.4921], hs_color: [89.256, 47.451], rgb_color: [196, 255, 134] },
            { brightness: 204, xy_color: [0.1784, 0.3104], hs_color: [187.547, 62.353], rgb_color: [96, 235, 255] },
            { brightness: 204, xy_color: [0.2137, 0.49], hs_color: [142.5, 56.471], rgb_color: [111, 255, 165] },
            { brightness: 204, xy_color: [0.5353, 0.4074], hs_color: [33.789, 74.51], rgb_color: [255, 172, 65] }
        ]
    },
    orange_fields: {
        name: "Orange fields", category: "Lush", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.4724, 0.4728], hs_color: [51.0, 78.431], rgb_color: [255, 225, 55] },
            { brightness: 204, xy_color: [0.5701, 0.3995], hs_color: [33.0, 86.275], rgb_color: [255, 156, 35] },
            { brightness: 204, xy_color: [0.3547, 0.5613], hs_color: [79.263, 74.51], rgb_color: [194, 255, 65] },
            { brightness: 204, xy_color: [0.5628, 0.3479], hs_color: [15.732, 64.314], rgb_color: [255, 134, 91] },
            { brightness: 204, xy_color: [0.5013, 0.4511], hs_color: [45.146, 80.784], rgb_color: [255, 204, 49] }
        ]
    },
    forest_adventure: {
        name: "Forest adventure", category: "Lush", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.1549, 0.1144], hs_color: [224.767, 75.686], rgb_color: [62, 111, 255] },
            { brightness: 204, xy_color: [0.1586, 0.2169], hs_color: [203.938, 75.686], rgb_color: [62, 178, 255] },
            { brightness: 204, xy_color: [0.4197, 0.5125], hs_color: [63.77, 74.902], rgb_color: [243, 255, 64] },
            { brightness: 204, xy_color: [0.2015, 0.6023], hs_color: [130.405, 67.843], rgb_color: [82, 255, 112] },
            { brightness: 204, xy_color: [0.3095, 0.5913], hs_color: [89.677, 72.941], rgb_color: [163, 255, 69] }
        ]
    },
    blue_planet: {
        name: "Blue planet", category: "Lush", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 139, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 139, xy_color: [0.1672, 0.593], hs_color: [147.064, 92.157], rgb_color: [20, 255, 126] },
            { brightness: 139, xy_color: [0.1915, 0.3638], hs_color: [173.379, 56.863], rgb_color: [110, 255, 239] },
            { brightness: 139, xy_color: [0.1624, 0.4067], hs_color: [168.804, 81.961], rgb_color: [46, 255, 216] },
            { brightness: 139, xy_color: [0.1566, 0.1795], hs_color: [210.619, 76.078], rgb_color: [61, 156, 255] },
            { brightness: 139, xy_color: [0.3314, 0.5391], hs_color: [86.71, 60.784], rgb_color: [186, 255, 100] }
        ]
    },
    meriete: {
        name: "Meriete", category: "Lush", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2710, "brightness": 204}, aliases: [],
        lights: [
            { brightness: 204, xy_color: [0.1685, 0.055], hs_color: [260.0, 100.0], rgb_color: [85, 0, 255] },
            { brightness: 204, xy_color: [0.1547, 0.1072], hs_color: [226.875, 75.294], rgb_color: [63, 105, 255] },
            { brightness: 255, xy_color: [0.2085, 0.1098], hs_color: [253.293, 65.49], rgb_color: [125, 88, 255] },
            { brightness: 255, xy_color: [0.2958, 0.1844], hs_color: [272.683, 48.235], rgb_color: [199, 132, 255] },
            { brightness: 204, xy_color: [0.4636, 0.4138], hs_color: [39.149, 55.294], rgb_color: [255, 206, 114] }
        ]
    },

    /* ===== Futuristic (6) ===== */
    soho: {
        name: "Soho", category: "Futuristic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 159, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 159, xy_color: [0.5019, 0.2751], hs_color: [342.128, 55.294], rgb_color: [255, 114, 156] },
            { brightness: 159, xy_color: [0.5904, 0.2495], hs_color: [331.951, 96.471], rgb_color: [255, 9, 124] },
            { brightness: 159, xy_color: [0.1916, 0.3954], hs_color: [166.093, 59.216], rgb_color: [104, 255, 220] },
            { brightness: 159, xy_color: [0.5115, 0.3625], hs_color: [20.704, 55.686], rgb_color: [255, 162, 113] },
            { brightness: 159, xy_color: [0.2219, 0.0825], hs_color: [268.421, 89.412], rgb_color: [135, 27, 255] }
        ]
    },
    vapor_wave: {
        name: "Vapor wave", category: "Futuristic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 199, ct_fallback: {"color_temp_kelvin": 2500, "brightness": 199}, aliases: [],
        lights: [
            { brightness: 199, xy_color: [0.1783, 0.1212], hs_color: [235.094, 62.353], rgb_color: [96, 109, 255] },
            { brightness: 199, xy_color: [0.2299, 0.0862], hs_color: [270.0, 89.412], rgb_color: [141, 27, 255] },
            { brightness: 199, xy_color: [0.4039, 0.1914], hs_color: [307.59, 65.098], rgb_color: [255, 89, 234] },
            { brightness: 199, xy_color: [0.5403, 0.4219], hs_color: [37.746, 83.529], rgb_color: [255, 176, 42] },
            { brightness: 199, xy_color: [0.474, 0.4378], hs_color: [44.0, 64.706], rgb_color: [255, 211, 90] }
        ]
    },
    magneto: {
        name: "Magneto", category: "Futuristic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Kitchen"], brightness: 224, ct_fallback: {"color_temp_kelvin": 2703, "brightness": 224}, aliases: [],
        lights: [
            { brightness: 224, xy_color: [0.1593, 0.1341], hs_color: [222.258, 72.941], rgb_color: [69, 124, 255] },
            { brightness: 224, xy_color: [0.1575, 0.2128], hs_color: [204.308, 76.471], rgb_color: [60, 176, 255] },
            { brightness: 224, xy_color: [0.171, 0.3389], hs_color: [180.347, 67.843], rgb_color: [82, 254, 255] },
            { brightness: 224, xy_color: [0.4215, 0.4895], hs_color: [61.091, 64.706], rgb_color: [252, 255, 90] },
            { brightness: 224, xy_color: [0.516, 0.4401], hs_color: [42.201, 81.961], rgb_color: [255, 193, 46] }
        ]
    },
    tyrell: {
        name: "Tyrell", category: "Futuristic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 129, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 129, xy_color: [0.2267, 0.0832], hs_color: [270.508, 92.549], rgb_color: [139, 19, 255] },
            { brightness: 129, xy_color: [0.37, 0.2328], hs_color: [306.0, 39.216], rgb_color: [255, 155, 245] },
            { brightness: 129, xy_color: [0.3977, 0.1832], hs_color: [305.172, 68.235], rgb_color: [255, 81, 240] },
            { brightness: 129, xy_color: [0.1586, 0.2579], hs_color: [195.918, 76.863], rgb_color: [59, 203, 255] },
            { brightness: 129, xy_color: [0.257, 0.1754], hs_color: [257.355, 47.451], rgb_color: [169, 134, 255] }
        ]
    },
    disturbia: {
        name: "Disturbia", category: "Futuristic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 161, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 161, xy_color: [0.3864, 0.1864], hs_color: [303.396, 62.353], rgb_color: [255, 96, 246] },
            { brightness: 161, xy_color: [0.5305, 0.261], hs_color: [338.571, 65.882], rgb_color: [255, 87, 147] },
            { brightness: 161, xy_color: [0.6587, 0.2924], hs_color: [353.46, 82.745], rgb_color: [255, 44, 67] },
            { brightness: 161, xy_color: [0.2132, 0.3113], hs_color: [190.088, 44.314], rgb_color: [142, 236, 255] },
            { brightness: 161, xy_color: [0.1616, 0.3754], hs_color: [173.824, 80.0], rgb_color: [51, 255, 234] }
        ]
    },
    hal: {
        name: "Hal", category: "Futuristic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 194, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 194, xy_color: [0.5953, 0.3092], hs_color: [0.745, 63.137], rgb_color: [255, 96, 94] },
            { brightness: 194, xy_color: [0.1589, 0.2701], hs_color: [193.776, 76.863], rgb_color: [59, 210, 255] },
            { brightness: 194, xy_color: [0.2135, 0.2508], hs_color: [210.508, 46.275], rgb_color: [137, 195, 255] },
            { brightness: 194, xy_color: [0.4846, 0.4442], hs_color: [44.246, 70.196], rgb_color: [255, 208, 76] },
            { brightness: 194, xy_color: [0.5641, 0.3328], hs_color: [10.0, 61.176], rgb_color: [255, 125, 99] }
        ]
    },

    /* ===== Halloween (8) ===== */
    trick_or_treat: {
        name: "Trick or treat", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Home", "Kitchen", "Office"], brightness: 140, ct_fallback: {"color_temp_kelvin": 2304, "brightness": 140}, aliases: [],
        lights: [
            { brightness: 140, xy_color: [0.1544, 0.0725], hs_color: [238.429, 74.902], rgb_color: [64, 69, 255] },
            { brightness: 140, xy_color: [0.1768, 0.0889], hs_color: [245.424, 69.412], rgb_color: [94, 78, 255] },
            { brightness: 140, xy_color: [0.2239, 0.0883], hs_color: [266.604, 83.137], rgb_color: [137, 43, 255] },
            { brightness: 140, xy_color: [0.3786, 0.2083], hs_color: [304.219, 50.196], rgb_color: [255, 127, 246] },
            { brightness: 140, xy_color: [0.6049, 0.3396], hs_color: [14.194, 72.941], rgb_color: [255, 113, 69] }
        ]
    },
    glowing_grins: {
        name: "Glowing grins", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home"], brightness: 120, ct_fallback: {"color_temp_kelvin": 2203, "brightness": 120}, aliases: [],
        lights: [
            { brightness: 120, xy_color: [0.6571, 0.2954], hs_color: [355.317, 80.392], rgb_color: [255, 50, 66] },
            { brightness: 120, xy_color: [0.6309, 0.3339], hs_color: [13.892, 79.608], rgb_color: [255, 99, 52] },
            { brightness: 120, xy_color: [0.5939, 0.379], hs_color: [28.091, 86.275], rgb_color: [255, 138, 35] },
            { brightness: 120, xy_color: [0.5352, 0.4035], hs_color: [32.903, 72.941], rgb_color: [255, 171, 69] },
            { brightness: 120, xy_color: [0.3134, 0.5923], hs_color: [88.571, 74.118], rgb_color: [165, 255, 66] }
        ]
    },
    spellbound: {
        name: "Spellbound", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 127, ct_fallback: {"color_temp_kelvin": 2004, "brightness": 127}, aliases: [],
        lights: [
            { brightness: 127, xy_color: [0.1993, 0.0703], hs_color: [265.105, 93.725], rgb_color: [116, 16, 255] },
            { brightness: 127, xy_color: [0.2084, 0.1209], hs_color: [250.385, 61.176], rgb_color: [126, 99, 255] },
            { brightness: 127, xy_color: [0.222, 0.5446], hs_color: [130.759, 56.863], rgb_color: [110, 255, 136] },
            { brightness: 127, xy_color: [0.306, 0.568], hs_color: [92.927, 64.314], rgb_color: [165, 255, 91] },
            { brightness: 127, xy_color: [0.5447, 0.4186], hs_color: [37.009, 83.922], rgb_color: [255, 173, 41] }
        ]
    },
    hocus_pocus: {
        name: "Hocus pocus", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Home", "Kitchen"], brightness: 115, ct_fallback: {"color_temp_kelvin": 2398, "brightness": 115}, aliases: [],
        lights: [
            { brightness: 115, xy_color: [0.197, 0.0688], hs_color: [265.185, 95.294], rgb_color: [114, 12, 255] },
            { brightness: 115, xy_color: [0.5849, 0.2633], hs_color: [340.2, 78.431], rgb_color: [255, 55, 121] },
            { brightness: 115, xy_color: [0.6915, 0.3083], hs_color: [10.353, 100.0], rgb_color: [255, 44, 0] },
            { brightness: 115, xy_color: [0.5535, 0.4119], hs_color: [35.556, 84.706], rgb_color: [255, 167, 39] },
            { brightness: 115, xy_color: [0.1664, 0.5595], hs_color: [150.522, 90.196], rgb_color: [25, 255, 142] }
        ]
    },
    toil_and_trouble: {
        name: "Toil and trouble", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Office"], brightness: 114, ct_fallback: {"color_temp_kelvin": 2217, "brightness": 114}, aliases: [],
        lights: [
            { brightness: 114, xy_color: [0.6899, 0.3075], hs_color: [8.952, 97.255], rgb_color: [255, 44, 7] },
            { brightness: 114, xy_color: [0.6236, 0.3551], hs_color: [22.332, 87.451], rgb_color: [255, 115, 32] },
            { brightness: 114, xy_color: [0.568, 0.389], hs_color: [29.406, 79.216], rgb_color: [255, 152, 53] },
            { brightness: 114, xy_color: [0.2447, 0.1235], hs_color: [264.286, 65.882], rgb_color: [155, 87, 255] },
            { brightness: 114, xy_color: [0.1972, 0.0689], hs_color: [265.185, 95.294], rgb_color: [114, 12, 255] }
        ]
    },
    witching_hour: {
        name: "Witching hour", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen", "Office"], brightness: 115, ct_fallback: {"color_temp_kelvin": 2500, "brightness": 115}, aliases: [],
        lights: [
            { brightness: 115, xy_color: [0.6615, 0.3268], hs_color: [14.805, 90.588], rgb_color: [255, 81, 24] },
            { brightness: 115, xy_color: [0.5893, 0.3531], hs_color: [18.71, 72.941], rgb_color: [255, 127, 69] },
            { brightness: 115, xy_color: [0.5259, 0.348], hs_color: [15.524, 56.078], rgb_color: [255, 149, 112] },
            { brightness: 115, xy_color: [0.1689, 0.1281], hs_color: [228.07, 67.059], rgb_color: [84, 118, 255] },
            { brightness: 115, xy_color: [0.1532, 0.0476], hs_color: [255.059, 100.0], rgb_color: [64, 0, 255] }
        ]
    },
    pandemonium: {
        name: "Pandemonium", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen"], brightness: 127, ct_fallback: {"color_temp_kelvin": 4505, "brightness": 128}, aliases: [],
        lights: [
            { brightness: 127, xy_color: [0.1646, 0.0531], hs_color: [259.059, 100.0], rgb_color: [81, 0, 255] },
            { brightness: 127, xy_color: [0.1827, 0.0708], hs_color: [255.789, 81.961], rgb_color: [101, 46, 255] },
            { brightness: 127, xy_color: [0.2207, 0.083], hs_color: [267.589, 87.843], rgb_color: [134, 31, 255] },
            { brightness: 127, xy_color: [0.2267, 0.1354], hs_color: [254.189, 58.039], rgb_color: [142, 107, 255] },
            { brightness: 127, xy_color: [0.2773, 0.1868], hs_color: [264.31, 45.49], rgb_color: [186, 139, 255] }
        ]
    },
    phantom: {
        name: "Phantom", category: "Halloween", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 102, ct_fallback: {"color_temp_kelvin": 4000, "brightness": 102}, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.1568, 0.1681], hs_color: [213.264, 75.686], rgb_color: [62, 148, 255] },
            { brightness: 102, xy_color: [0.1597, 0.2673], hs_color: [194.227, 76.078], rgb_color: [61, 209, 255] },
            { brightness: 102, xy_color: [0.2258, 0.3244], hs_color: [185.567, 38.039], rgb_color: [158, 246, 255] },
            { brightness: 102, xy_color: [0.4281, 0.3412], hs_color: [13.571, 32.941], rgb_color: [255, 190, 171] },
            { brightness: 102, xy_color: [0.5217, 0.3592], hs_color: [19.315, 57.255], rgb_color: [255, 156, 109] }
        ]
    },

    /* ===== Winter holidays (10) ===== */
    snow_sparkle: {
        name: "Snow sparkle", category: "Winter holidays", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen", "Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2703, "brightness": 101}, aliases: [],
        lights: [
            { brightness: 101, xy_color: [0.1532, 0.0476], hs_color: [255.059, 100.0], rgb_color: [64, 0, 255] },
            { brightness: 255, xy_color: [0.1832, 0.1196], hs_color: [237.662, 60.392], rgb_color: [101, 107, 255] },
            { brightness: 101, xy_color: [0.1623, 0.4022], hs_color: [169.615, 81.569], rgb_color: [47, 255, 219] },
            { brightness: 101, xy_color: [0.549, 0.3849], hs_color: [27.514, 70.98], rgb_color: [255, 157, 74] },
            { brightness: 101, xy_color: [0.6373, 0.3447], hs_color: [19.733, 88.235], rgb_color: [255, 104, 30] }
        ]
    },
    under_the_tree: {
        name: "Under the tree", category: "Winter holidays", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen", "Office"], brightness: 102, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 102}, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.189, 0.5037], hs_color: [148.276, 68.235], rgb_color: [81, 255, 163] },
            { brightness: 102, xy_color: [0.1711, 0.6741], hs_color: [136.639, 93.333], rgb_color: [17, 255, 83] },
            { brightness: 102, xy_color: [0.5075, 0.44], hs_color: [42.424, 77.647], rgb_color: [255, 197, 57] },
            { brightness: 102, xy_color: [0.523, 0.3581], hs_color: [18.904, 57.255], rgb_color: [255, 155, 109] },
            { brightness: 102, xy_color: [0.6777, 0.3085], hs_color: [5.676, 87.059], rgb_color: [255, 54, 33] }
        ]
    },
    nutcracker: {
        name: "Nutcracker", category: "Winter holidays", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen", "Living room"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2500, "brightness": 102}, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.5393, 0.4205], hs_color: [37.429, 82.353], rgb_color: [255, 176, 45] },
            { brightness: 102, xy_color: [0.445, 0.448], hs_color: [49.6, 58.824], rgb_color: [255, 229, 105] },
            { brightness: 102, xy_color: [0.1995, 0.4599], hs_color: [151.948, 60.392], rgb_color: [101, 255, 183] },
            { brightness: 255, xy_color: [0.1592, 0.2333], hs_color: [200.829, 75.686], rgb_color: [62, 188, 255] },
            { brightness: 102, xy_color: [0.1553, 0.0903], hs_color: [232.421, 74.51], rgb_color: [65, 89, 255] }
        ]
    },
    jolly: {
        name: "Jolly", category: "Winter holidays", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2604, "brightness": 102}, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.1559, 0.1524], hs_color: [216.186, 76.078], rgb_color: [61, 138, 255] },
            { brightness: 102, xy_color: [0.4667, 0.238], hs_color: [327.273, 60.392], rgb_color: [255, 101, 185] },
            { brightness: 102, xy_color: [0.5925, 0.3249], hs_color: [7.857, 65.882], rgb_color: [255, 109, 87] },
            { brightness: 102, xy_color: [0.4925, 0.4286], hs_color: [40.465, 67.451], rgb_color: [255, 199, 83] },
            { brightness: 255, xy_color: [0.1889, 0.5053], hs_color: [148.457, 68.627], rgb_color: [80, 255, 163] }
        ]
    },
    golden_star: {
        name: "Golden star", category: "Winter holidays", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 117}, aliases: [],
        lights: [
            { brightness: 255, xy_color: [0.482, 0.4455], hs_color: [44.831, 69.804], rgb_color: [255, 210, 77] },
            { brightness: 117, xy_color: [0.5057, 0.4345], hs_color: [41.053, 74.51], rgb_color: [255, 195, 65] },
            { brightness: 117, xy_color: [0.5717, 0.3975], hs_color: [32.477, 85.49], rgb_color: [255, 155, 37] },
            { brightness: 117, xy_color: [0.6233, 0.3222], hs_color: [8.065, 72.941], rgb_color: [255, 94, 69] },
            { brightness: 117, xy_color: [0.6813, 0.3034], hs_color: [2.192, 85.882], rgb_color: [255, 44, 36] }
        ]
    },
    silent_night: {
        name: "Silent night", category: "Winter holidays", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Living room"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 97}, aliases: [],
        lights: [
            { brightness: 97, xy_color: [0.4418, 0.3496], hs_color: [17.053, 37.255], rgb_color: [255, 187, 160] },
            { brightness: 97, xy_color: [0.4658, 0.3667], hs_color: [23.59, 45.882], rgb_color: [255, 184, 138] },
            { brightness: 97, xy_color: [0.4777, 0.3856], hs_color: [29.552, 52.549], rgb_color: [255, 187, 121] },
            { brightness: 255, xy_color: [0.5077, 0.3696], hs_color: [23.077, 56.078], rgb_color: [255, 167, 112] },
            { brightness: 255, xy_color: [0.5334, 0.3632], hs_color: [20.516, 60.784], rgb_color: [255, 153, 100] }
        ]
    },
    color_burst: {
        name: "Color burst", category: "Winter holidays", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 77, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 77, xy_color: [0.3188, 0.1278], hs_color: [286.757, 87.059], rgb_color: [206, 33, 255] },
            { brightness: 77, xy_color: [0.6495, 0.288], hs_color: [350.9, 82.745], rgb_color: [255, 44, 76] },
            { brightness: 77, xy_color: [0.5702, 0.3307], hs_color: [9.114, 61.961], rgb_color: [255, 121, 97] },
            { brightness: 77, xy_color: [0.1813, 0.1037], hs_color: [242.577, 63.922], rgb_color: [99, 92, 255] },
            { brightness: 77, xy_color: [0.4515, 0.4742], hs_color: [53.596, 69.804], rgb_color: [255, 236, 77] }
        ]
    },
    crystalline: {
        name: "Crystalline", category: "Winter holidays", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 84, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 84, xy_color: [0.3938, 0.3119], hs_color: [349.355, 24.314], rgb_color: [255, 193, 204] },
            { brightness: 84, xy_color: [0.4332, 0.3513], hs_color: [18.462, 35.686], rgb_color: [255, 192, 164] },
            { brightness: 84, xy_color: [0.1882, 0.202], hs_color: [216.327, 57.647], rgb_color: [108, 166, 255] },
            { brightness: 84, xy_color: [0.1659, 0.1712], hs_color: [215.932, 69.412], rgb_color: [78, 149, 255] },
            { brightness: 84, xy_color: [0.3373, 0.2571], hs_color: [291.692, 25.49], rgb_color: [246, 190, 255] }
        ]
    },
    rosy_sparkle: {
        name: "Rosy sparkle", category: "Winter holidays", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 97, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 97, xy_color: [0.4949, 0.3565], hs_color: [18.605, 50.588], rgb_color: [255, 166, 126] },
            { brightness: 97, xy_color: [0.4366, 0.3393], hs_color: [12.273, 34.51], rgb_color: [255, 185, 167] },
            { brightness: 97, xy_color: [0.4914, 0.3119], hs_color: [357.857, 43.922], rgb_color: [255, 143, 147] },
            { brightness: 97, xy_color: [0.4435, 0.2571], hs_color: [330.24, 49.02], rgb_color: [255, 130, 192] },
            { brightness: 97, xy_color: [0.3613, 0.2005], hs_color: [297.143, 49.412], rgb_color: [249, 129, 255] }
        ]
    },
    festive_fun: {
        name: "Festive fun", category: "Winter holidays", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home"], brightness: 89, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 89}, aliases: [],
        lights: [
            { brightness: 89, xy_color: [0.1541, 0.081], hs_color: [234.688, 75.294], rgb_color: [63, 80, 255] },
            { brightness: 89, xy_color: [0.1778, 0.0604], hs_color: [260.084, 93.725], rgb_color: [96, 16, 255] },
            { brightness: 89, xy_color: [0.1949, 0.0678], hs_color: [264.691, 95.294], rgb_color: [112, 12, 255] },
            { brightness: 89, xy_color: [0.1977, 0.0732], hs_color: [261.991, 86.667], rgb_color: [115, 34, 255] },
            { brightness: 89, xy_color: [0.6206, 0.3214], hs_color: [7.826, 72.157], rgb_color: [255, 95, 71] }
        ]
    },

    /* ===== Daily (6) ===== */
    nighttime: {
        name: "Nighttime", category: "Daily", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Full Coridor", "Kitchen"], brightness: 16, ct_fallback: null, aliases: ["NightTime"],
        lights: [
            { brightness: 16, xy_color: [0.6583, 0.3021], hs_color: [359.695, 77.255], rgb_color: [255, 58, 59] },
            { brightness: 16, xy_color: [0.6449, 0.3288], hs_color: [13.081, 82.745], rgb_color: [255, 90, 44] },
            { brightness: 16, xy_color: [0.6182, 0.352], hs_color: [20.19, 82.745], rgb_color: [255, 115, 44] },
            { brightness: 16, xy_color: [0.5819, 0.3813], hs_color: [27.536, 81.176], rgb_color: [255, 143, 48] },
            { brightness: 16, xy_color: [0.5375, 0.404], hs_color: [32.872, 73.725], rgb_color: [255, 170, 67] }
        ]
    },
    sleepy: {
        name: "Sleepy", category: "Daily", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 65, ct_fallback: {"color_temp_kelvin": 2000, "brightness": 65}, aliases: [],
        lights: [
            { brightness: 65, xy_color: [0.6444, 0.3207], hs_color: [8.955, 78.824], rgb_color: [255, 84, 54] },
            { brightness: 65, xy_color: [0.6203, 0.325], hs_color: [9.032, 72.941], rgb_color: [255, 97, 69] },
            { brightness: 65, xy_color: [0.5977, 0.3585], hs_color: [20.711, 77.255], rgb_color: [255, 126, 58] },
            { brightness: 65, xy_color: [0.5609, 0.3867], hs_color: [28.437, 75.294], rgb_color: [255, 154, 63] },
            { brightness: 65, xy_color: [0.5267, 0.4091], hs_color: [34.239, 72.157], rgb_color: [255, 176, 71] }
        ]
    },
    unwind: {
        name: "Unwind", category: "Daily", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 114, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 114, xy_color: [0.5796, 0.3787], hs_color: [26.733, 79.216], rgb_color: [255, 143, 53] },
            { brightness: 114, xy_color: [0.5594, 0.4008], hs_color: [32.464, 81.176], rgb_color: [255, 160, 48] },
            { brightness: 114, xy_color: [0.5369, 0.4148], hs_color: [35.879, 78.039], rgb_color: [255, 175, 56] },
            { brightness: 114, xy_color: [0.5114, 0.4192], hs_color: [37.333, 70.588], rgb_color: [255, 187, 75] },
            { brightness: 114, xy_color: [0.4849, 0.4189], hs_color: [38.491, 62.353], rgb_color: [255, 198, 96] }
        ]
    },
    storybook: {
        name: "Storybook", category: "Daily", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 177, ct_fallback: null, aliases: ["StoryBook"],
        lights: [
            { brightness: 177, xy_color: [0.4369, 0.4086], hs_color: [41.0, 47.059], rgb_color: [255, 217, 135] },
            { brightness: 177, xy_color: [0.4601, 0.415], hs_color: [39.712, 54.51], rgb_color: [255, 208, 116] },
            { brightness: 177, xy_color: [0.4833, 0.4186], hs_color: [38.734, 61.961], rgb_color: [255, 199, 97] },
            { brightness: 177, xy_color: [0.5108, 0.4191], hs_color: [37.207, 70.196], rgb_color: [255, 187, 76] },
            { brightness: 177, xy_color: [0.5396, 0.4118], hs_color: [35.276, 78.039], rgb_color: [255, 173, 56] }
        ]
    },
    shine: {
        name: "Shine", category: "Daily", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, xy_color: [0.4364, 0.4087], hs_color: [41.0, 47.059], rgb_color: [255, 217, 135] },
            { brightness: 255, xy_color: [0.4728, 0.4174], hs_color: [39.06, 58.431], rgb_color: [255, 203, 106] },
            { brightness: 255, xy_color: [0.495, 0.4194], hs_color: [38.084, 65.49], rgb_color: [255, 194, 88] },
            { brightness: 255, xy_color: [0.5208, 0.4183], hs_color: [36.898, 73.333], rgb_color: [255, 183, 68] }
        ]
    },
    arise: {
        name: "Arise", category: "Daily", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, xy_color: [0.3472, 0.348], hs_color: [39.31, 11.373], rgb_color: [255, 245, 226] },
            { brightness: 255, xy_color: [0.3671, 0.3629], hs_color: [40.0, 20.0], rgb_color: [255, 238, 204] },
            { brightness: 255, xy_color: [0.385, 0.3743], hs_color: [40.0, 27.059], rgb_color: [255, 232, 186] },
            { brightness: 255, xy_color: [0.4043, 0.3858], hs_color: [39.31, 34.118], rgb_color: [255, 225, 168] },
            { brightness: 255, xy_color: [0.4271, 0.4052], hs_color: [41.786, 43.922], rgb_color: [255, 221, 143] }
        ]
    },

    /* ===== Race Day (7) ===== */
    silverstone: {
        name: "Silverstone", category: "Race Day", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen", "Office"], brightness: 152, ct_fallback: {"color_temp_kelvin": 3610, "brightness": 152}, aliases: [],
        lights: [
            { brightness: 152, xy_color: [0.5949, 0.2738], hs_color: [344.688, 75.294], rgb_color: [255, 63, 112] },
            { brightness: 152, xy_color: [0.522, 0.3471], hs_color: [15.0, 54.902], rgb_color: [255, 150, 115] },
            { brightness: 152, xy_color: [0.5236, 0.386], hs_color: [27.975, 63.922], rgb_color: [255, 168, 92] },
            { brightness: 152, xy_color: [0.244, 0.1708], hs_color: [252.295, 47.843], rgb_color: [158, 133, 255] },
            { brightness: 152, xy_color: [0.2209, 0.2477], hs_color: [213.818, 43.137], rgb_color: [145, 193, 255] }
        ]
    },
    zandvoort: {
        name: "Zandvoort", category: "Race Day", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 216, ct_fallback: {"color_temp_kelvin": 2695, "brightness": 216}, aliases: [],
        lights: [
            { brightness: 216, xy_color: [0.5462, 0.3602], hs_color: [19.752, 63.137], rgb_color: [255, 147, 94] },
            { brightness: 216, xy_color: [0.5087, 0.4226], hs_color: [38.122, 70.98], rgb_color: [255, 189, 74] },
            { brightness: 216, xy_color: [0.389, 0.4329], hs_color: [60.606, 38.824], rgb_color: [254, 255, 156] },
            { brightness: 216, xy_color: [0.2237, 0.2599], hs_color: [210.28, 41.961], rgb_color: [148, 201, 255] },
            { brightness: 216, xy_color: [0.162, 0.1817], hs_color: [212.283, 72.157], rgb_color: [71, 156, 255] }
        ]
    },
    singapore: {
        name: "Singapore", category: "Race Day", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor"], brightness: 193, ct_fallback: {"color_temp_kelvin": 5525, "brightness": 193}, aliases: [],
        lights: [
            { brightness: 193, xy_color: [0.1645, 0.1023], hs_color: [233.864, 69.02], rgb_color: [79, 97, 255] },
            { brightness: 193, xy_color: [0.4543, 0.2814], hs_color: [340.885, 44.314], rgb_color: [255, 142, 178] },
            { brightness: 193, xy_color: [0.1711, 0.2357], hs_color: [203.294, 66.667], rgb_color: [85, 189, 255] },
            { brightness: 193, xy_color: [0.2285, 0.4292], hs_color: [149.492, 46.275], rgb_color: [137, 255, 195] },
            { brightness: 193, xy_color: [0.4476, 0.4542], hs_color: [50.446, 61.569], rgb_color: [255, 230, 98] }
        ]
    },
    sao_paulo: {
        name: "São Paulo", category: "Race Day", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Corridor", "Kitchen"], brightness: 192, ct_fallback: {"color_temp_kelvin": 4545, "brightness": 192}, aliases: [],
        lights: [
            { brightness: 192, xy_color: [0.4421, 0.4811], hs_color: [55.909, 69.02], rgb_color: [255, 243, 79] },
            { brightness: 192, xy_color: [0.4154, 0.4646], hs_color: [58.705, 54.51], rgb_color: [255, 252, 116] },
            { brightness: 192, xy_color: [0.2996, 0.4535], hs_color: [106.364, 34.51], rgb_color: [187, 255, 167] },
            { brightness: 192, xy_color: [0.1934, 0.4537], hs_color: [154.875, 62.745], rgb_color: [95, 255, 188] },
            { brightness: 192, xy_color: [0.1859, 0.2404], hs_color: [205.772, 58.431], rgb_color: [106, 191, 255] }
        ]
    },
    miami_race_day: {
        name: "Miami", category: "Race Day", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 192, ct_fallback: {"color_temp_kelvin": 2326, "brightness": 192}, aliases: [],
        lights: [
            { brightness: 192, xy_color: [0.5335, 0.3789], hs_color: [25.818, 64.706], rgb_color: [255, 161, 90] },
            { brightness: 192, xy_color: [0.5573, 0.3409], hs_color: [12.994, 61.569], rgb_color: [255, 132, 98] },
            { brightness: 192, xy_color: [0.5371, 0.2735], hs_color: [343.5, 62.745], rgb_color: [255, 95, 139] },
            { brightness: 192, xy_color: [0.2007, 0.2178], hs_color: [216.09, 52.157], rgb_color: [122, 175, 255] },
            { brightness: 192, xy_color: [0.1621, 0.3061], hs_color: [187.225, 74.902], rgb_color: [64, 232, 255] }
        ]
    },
    suzuka: {
        name: "Suzuka", category: "Race Day", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 164, ct_fallback: {"color_temp_kelvin": 4000, "brightness": 164}, aliases: [],
        lights: [
            { brightness: 164, xy_color: [0.2242, 0.0946], hs_color: [264.545, 77.647], rgb_color: [138, 57, 255] },
            { brightness: 164, xy_color: [0.3482, 0.1913], hs_color: [292.273, 51.765], rgb_color: [238, 123, 255] },
            { brightness: 164, xy_color: [0.4634, 0.2642], hs_color: [335.077, 50.98], rgb_color: [255, 125, 179] },
            { brightness: 164, xy_color: [0.4485, 0.3245], hs_color: [3.371, 34.902], rgb_color: [255, 171, 166] },
            { brightness: 164, xy_color: [0.4195, 0.445], hs_color: [53.953, 50.588], rgb_color: [255, 242, 126] }
        ]
    },
    bahrain: {
        name: "Bahrain", category: "Race Day", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 151, ct_fallback: {"color_temp_kelvin": 2445, "brightness": 151}, aliases: [],
        lights: [
            { brightness: 151, xy_color: [0.1708, 0.2751], hs_color: [194.651, 67.451], rgb_color: [83, 213, 255] },
            { brightness: 151, xy_color: [0.2245, 0.2928], hs_color: [198.235, 40.0], rgb_color: [153, 224, 255] },
            { brightness: 151, xy_color: [0.4785, 0.3995], hs_color: [33.803, 55.686], rgb_color: [255, 193, 113] },
            { brightness: 151, xy_color: [0.5334, 0.4045], hs_color: [33.081, 72.549], rgb_color: [255, 172, 70] },
            { brightness: 151, xy_color: [0.5896, 0.3706], hs_color: [24.828, 79.608], rgb_color: [255, 136, 52] }
        ]
    },

    /* ===== Romantic (7) ===== */
    ruby_romance: {
        name: "Ruby romance", category: "Romantic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen", "Office"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2299, "brightness": 115}, aliases: [],
        lights: [
            { brightness: 115, xy_color: [0.5079, 0.3289], hs_color: [7.258, 48.627], rgb_color: [255, 146, 131] },
            { brightness: 255, xy_color: [0.543, 0.3551], hs_color: [17.692, 61.176], rgb_color: [255, 145, 99] },
            { brightness: 255, xy_color: [0.5835, 0.339], hs_color: [12.982, 67.059], rgb_color: [255, 121, 84] },
            { brightness: 115, xy_color: [0.5992, 0.2903], hs_color: [352.159, 69.02], rgb_color: [255, 79, 102] },
            { brightness: 115, xy_color: [0.6488, 0.2876], hs_color: [350.9, 82.745], rgb_color: [255, 44, 76] }
        ]
    },
    city_of_love: {
        name: "City of love", category: "Romantic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen", "Office"], brightness: 115, ct_fallback: {"color_temp_kelvin": 2198, "brightness": 115}, aliases: [],
        lights: [
            { brightness: 115, xy_color: [0.1532, 0.0479], hs_color: [255.059, 100.0], rgb_color: [64, 0, 255] },
            { brightness: 115, xy_color: [0.1543, 0.0922], hs_color: [231.25, 75.294], rgb_color: [63, 91, 255] },
            { brightness: 115, xy_color: [0.1569, 0.1899], hs_color: [208.763, 76.078], rgb_color: [61, 162, 255] },
            { brightness: 115, xy_color: [0.589, 0.3719], hs_color: [25.0, 80.0], rgb_color: [255, 136, 51] },
            { brightness: 115, xy_color: [0.5311, 0.4235], hs_color: [38.235, 80.0], rgb_color: [255, 181, 51] }
        ]
    },
    sunset_allure: {
        name: "Sunset allure", category: "Romantic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home"], brightness: 107, ct_fallback: {"color_temp_kelvin": 2203, "brightness": 107}, aliases: [],
        lights: [
            { brightness: 107, xy_color: [0.5881, 0.3451], hs_color: [15.754, 70.196], rgb_color: [255, 123, 76] },
            { brightness: 107, xy_color: [0.559, 0.3701], hs_color: [23.39, 69.412], rgb_color: [255, 147, 78] },
            { brightness: 107, xy_color: [0.5363, 0.3986], hs_color: [31.319, 71.373], rgb_color: [255, 168, 73] },
            { brightness: 107, xy_color: [0.2827, 0.189], hs_color: [266.379, 45.49], rgb_color: [190, 139, 255] },
            { brightness: 107, xy_color: [0.2394, 0.1596], hs_color: [253.385, 50.98], rgb_color: [154, 125, 255] }
        ]
    },
    lovebirds: {
        name: "Lovebirds", category: "Romantic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Toilet"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2247, "brightness": 102}, aliases: [],
        lights: [
            { brightness: 102, xy_color: [0.5202, 0.4369], hs_color: [41.34, 81.961], rgb_color: [255, 190, 46] },
            { brightness: 255, xy_color: [0.5025, 0.4151], hs_color: [36.568, 66.275], rgb_color: [255, 189, 86] },
            { brightness: 102, xy_color: [0.5149, 0.4116], hs_color: [35.114, 69.02], rgb_color: [255, 182, 79] },
            { brightness: 102, xy_color: [0.5528, 0.3806], hs_color: [26.333, 70.588], rgb_color: [255, 154, 75] },
            { brightness: 102, xy_color: [0.5787, 0.393], hs_color: [31.493, 86.667], rgb_color: [255, 150, 34] }
        ]
    },
    smitten: {
        name: "Smitten", category: "Romantic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 154, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 154, xy_color: [0.4746, 0.2932], hs_color: [348.0, 45.098], rgb_color: [255, 140, 163] },
            { brightness: 154, xy_color: [0.5347, 0.3333], hs_color: [9.429, 54.902], rgb_color: [255, 137, 115] },
            { brightness: 154, xy_color: [0.5285, 0.3165], hs_color: [1.86, 50.588], rgb_color: [255, 130, 126] },
            { brightness: 154, xy_color: [0.5353, 0.3501], hs_color: [16.107, 58.431], rgb_color: [255, 146, 106] },
            { brightness: 154, xy_color: [0.5508, 0.3704], hs_color: [23.158, 67.059], rgb_color: [255, 150, 84] }
        ]
    },
    glitz_and_glam: {
        name: "Glitz and glam", category: "Romantic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Office"], brightness: 127, ct_fallback: {"color_temp_kelvin": 2500, "brightness": 127}, aliases: [],
        lights: [
            { brightness: 127, xy_color: [0.45, 0.198], hs_color: [315.306, 76.863], rgb_color: [255, 59, 205] },
            { brightness: 127, xy_color: [0.4007, 0.2296], hs_color: [314.634, 48.235], rgb_color: [255, 132, 225] },
            { brightness: 127, xy_color: [0.4469, 0.273], hs_color: [336.522, 45.098], rgb_color: [255, 140, 185] },
            { brightness: 127, xy_color: [0.5565, 0.3924], hs_color: [30.0, 76.078], rgb_color: [255, 158, 61] },
            { brightness: 127, xy_color: [0.5856, 0.3736], hs_color: [25.248, 79.216], rgb_color: [255, 138, 53] }
        ]
    },
    promise: {
        name: "Promise", category: "Romantic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Home", "Kitchen"], brightness: 255, ct_fallback: {"color_temp_kelvin": 2703, "brightness": 127}, aliases: [],
        lights: [
            { brightness: 127, xy_color: [0.512, 0.318], hs_color: [1.983, 47.451], rgb_color: [255, 138, 134] },
            { brightness: 127, xy_color: [0.4791, 0.3551], hs_color: [18.151, 46.667], rgb_color: [255, 172, 136] },
            { brightness: 127, xy_color: [0.2829, 0.1872], hs_color: [266.667, 45.882], rgb_color: [190, 138, 255] },
            { brightness: 255, xy_color: [0.1912, 0.2288], hs_color: [210.21, 56.078], rgb_color: [112, 183, 255] },
            { brightness: 127, xy_color: [0.3156, 0.4254], hs_color: [98.919, 29.02], rgb_color: [207, 255, 181] }
        ]
    },

    /* ===== Vibrant (3) ===== */
    juicy_watermelon: {
        name: "Juicy watermelon", category: "Vibrant", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, xy_color: [0.3145, 0.4451], hs_color: [98.372, 33.725], rgb_color: [200, 255, 169] },
            { brightness: 255, xy_color: [0.3968, 0.3785], hs_color: [37.975, 30.98], rgb_color: [255, 226, 176] },
            { brightness: 255, xy_color: [0.4726, 0.3382], hs_color: [10.556, 42.353], rgb_color: [255, 166, 147] },
            { brightness: 255, xy_color: [0.3724, 0.3764], hs_color: [46.0, 23.529], rgb_color: [255, 241, 195] },
            { brightness: 255, xy_color: [0.3513, 0.3616], hs_color: [50.526, 14.902], rgb_color: [255, 249, 217] }
        ]
    },
    summer_splash: {
        name: "Summer splash", category: "Vibrant", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 192, ct_fallback: {"color_temp_kelvin": 3521, "brightness": 192}, aliases: [],
        lights: [
            { brightness: 192, xy_color: [0.4054, 0.3863], hs_color: [39.545, 34.51], rgb_color: [255, 225, 167] },
            { brightness: 192, xy_color: [0.3865, 0.3606], hs_color: [30.938, 25.098], rgb_color: [255, 224, 191] },
            { brightness: 192, xy_color: [0.413, 0.3408], hs_color: [13.784, 29.02], rgb_color: [255, 198, 181] },
            { brightness: 192, xy_color: [0.4745, 0.3121], hs_color: [357.115, 40.784], rgb_color: [255, 151, 156] },
            { brightness: 192, xy_color: [0.4516, 0.2303], hs_color: [323.529, 60.0], rgb_color: [255, 102, 195] }
        ]
    },
    fruity_popsicle: {
        name: "Fruity popsicle", category: "Vibrant", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 203, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 203, xy_color: [0.5555, 0.3219], hs_color: [5.342, 57.255], rgb_color: [255, 122, 109] },
            { brightness: 203, xy_color: [0.4354, 0.4081], hs_color: [40.84, 46.667], rgb_color: [255, 217, 136] },
            { brightness: 203, xy_color: [0.4374, 0.3546], hs_color: [20.211, 37.255], rgb_color: [255, 192, 160] },
            { brightness: 203, xy_color: [0.4818, 0.4563], hs_color: [46.984, 74.118], rgb_color: [255, 214, 66] },
            { brightness: 203, xy_color: [0.3794, 0.3712], hs_color: [40.0, 24.706], rgb_color: [255, 234, 192] }
        ]
    },

    /* ===== Wanderlust (6) ===== */
    rome: {
        name: "Rome", category: "Wanderlust", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 227, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 227, xy_color: [0.3008, 0.3836], hs_color: [122.727, 17.255], rgb_color: [211, 255, 213] },
            { brightness: 227, xy_color: [0.4191, 0.3684], hs_color: [28.315, 34.902], rgb_color: [255, 208, 166] },
            { brightness: 227, xy_color: [0.433, 0.4087], hs_color: [41.538, 45.882], rgb_color: [255, 219, 138] },
            { brightness: 227, xy_color: [0.4739, 0.4484], hs_color: [46.207, 68.235], rgb_color: [255, 215, 81] },
            { brightness: 227, xy_color: [0.3797, 0.3653], hs_color: [36.393, 23.922], rgb_color: [255, 231, 194] }
        ]
    },
    santorini: {
        name: "Santorini", category: "Wanderlust", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 202, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 202, xy_color: [0.4652, 0.2942], hs_color: [347.455, 43.137], rgb_color: [255, 145, 168] },
            { brightness: 202, xy_color: [0.2443, 0.2784], hs_color: [209.647, 33.333], rgb_color: [170, 213, 255] },
            { brightness: 202, xy_color: [0.3954, 0.3806], hs_color: [39.494, 30.98], rgb_color: [255, 228, 176] },
            { brightness: 202, xy_color: [0.3625, 0.3707], hs_color: [48.0, 19.608], rgb_color: [255, 245, 205] },
            { brightness: 202, xy_color: [0.3375, 0.3508], hs_color: [57.273, 8.627], rgb_color: [255, 254, 233] }
        ]
    },
    coastal_nights: {
        name: "Coastal nights", category: "Wanderlust", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 166, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 166, xy_color: [0.3944, 0.204], hs_color: [307.917, 56.471], rgb_color: [255, 111, 236] },
            { brightness: 166, xy_color: [0.2167, 0.1343], hs_color: [249.863, 57.255], rgb_color: [133, 109, 255] },
            { brightness: 166, xy_color: [0.4061, 0.3293], hs_color: [5.538, 25.49], rgb_color: [255, 196, 190] },
            { brightness: 166, xy_color: [0.4302, 0.3957], hs_color: [37.982, 42.745], rgb_color: [255, 215, 146] },
            { brightness: 166, xy_color: [0.3929, 0.3903], hs_color: [44.444, 31.765], rgb_color: [255, 234, 174] }
        ]
    },
    island_warmth: {
        name: "Island warmth", category: "Wanderlust", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 154, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 154, xy_color: [0.5491, 0.3876], hs_color: [28.197, 71.765], rgb_color: [255, 158, 72] },
            { brightness: 154, xy_color: [0.4348, 0.3526], hs_color: [18.913, 36.078], rgb_color: [255, 192, 163] },
            { brightness: 154, xy_color: [0.4815, 0.3629], hs_color: [21.6, 49.02], rgb_color: [255, 175, 130] },
            { brightness: 154, xy_color: [0.469, 0.4167], hs_color: [39.041, 57.255], rgb_color: [255, 204, 109] },
            { brightness: 154, xy_color: [0.4374, 0.3994], hs_color: [38.087, 45.098], rgb_color: [255, 213, 140] }
        ]
    },
    ocean_escape: {
        name: "Ocean escape", category: "Wanderlust", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 255, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 255, xy_color: [0.2855, 0.4152], hs_color: [125.373, 26.275], rgb_color: [188, 255, 194] },
            { brightness: 255, xy_color: [0.3323, 0.3538], hs_color: [73.043, 9.02], rgb_color: [250, 255, 232] },
            { brightness: 255, xy_color: [0.4155, 0.379], hs_color: [33.913, 36.078], rgb_color: [255, 215, 163] },
            { brightness: 255, xy_color: [0.2824, 0.3083], hs_color: [207.273, 17.255], rgb_color: [211, 235, 255] },
            { brightness: 255, xy_color: [0.3586, 0.3677], hs_color: [49.565, 18.039], rgb_color: [255, 247, 209] }
        ]
    },
    downtown_drizzle: {
        name: "Downtown drizzle", category: "Wanderlust", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 75, ct_fallback: {"color_temp_kelvin": 3135, "brightness": 75}, aliases: [],
        lights: [
            { brightness: 75, xy_color: [0.666, 0.298], hs_color: [357.115, 81.569], rgb_color: [255, 47, 57] },
            { brightness: 75, xy_color: [0.5028, 0.2938], hs_color: [350.156, 50.196], rgb_color: [255, 127, 148] },
            { brightness: 75, xy_color: [0.5633, 0.3801], hs_color: [26.489, 73.725], rgb_color: [255, 150, 67] },
            { brightness: 75, xy_color: [0.5184, 0.4232], hs_color: [38.211, 74.51], rgb_color: [255, 186, 65] },
            { brightness: 75, xy_color: [0.4251, 0.4111], hs_color: [43.54, 44.314], rgb_color: [255, 224, 142] }
        ]
    },

    /* ===== Rustic (5) ===== */
    amber_robin: {
        name: "Amber robin", category: "Rustic", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 192, ct_fallback: {"color_temp_kelvin": 2703, "brightness": 192}, aliases: [],
        lights: [
            { brightness: 192, xy_color: [0.4288, 0.3977], hs_color: [39.083, 42.745], rgb_color: [255, 217, 146] },
            { brightness: 192, xy_color: [0.4645, 0.4167], hs_color: [39.86, 56.078], rgb_color: [255, 207, 112] },
            { brightness: 192, xy_color: [0.5064, 0.4399], hs_color: [42.335, 77.255], rgb_color: [255, 197, 58] },
            { brightness: 192, xy_color: [0.5271, 0.4166], hs_color: [36.126, 74.902], rgb_color: [255, 179, 64] },
            { brightness: 192, xy_color: [0.5954, 0.3805], hs_color: [28.8, 88.235], rgb_color: [255, 138, 30] }
        ]
    },
    woodland_toadstool: {
        name: "Woodland toadstool", category: "Rustic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 205, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 205, xy_color: [0.6358, 0.313], hs_color: [4.468, 73.725], rgb_color: [255, 81, 67] },
            { brightness: 205, xy_color: [0.4551, 0.4043], hs_color: [37.385, 50.98], rgb_color: [255, 206, 125] },
            { brightness: 205, xy_color: [0.3955, 0.4494], hs_color: [61.565, 45.098], rgb_color: [252, 255, 140] },
            { brightness: 205, xy_color: [0.4206, 0.4038], hs_color: [42.617, 41.961], rgb_color: [255, 224, 148] },
            { brightness: 205, xy_color: [0.5503, 0.3889], hs_color: [28.865, 72.549], rgb_color: [255, 159, 70] }
        ]
    },
    pumpkin_spice: {
        name: "Pumpkin spice", category: "Rustic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 179, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 179, xy_color: [0.5414, 0.3972], hs_color: [31.135, 72.549], rgb_color: [255, 166, 70] },
            { brightness: 179, xy_color: [0.5167, 0.4023], hs_color: [32.824, 66.667], rgb_color: [255, 178, 85] },
            { brightness: 179, xy_color: [0.4731, 0.3797], hs_color: [27.656, 50.196], rgb_color: [255, 186, 127] },
            { brightness: 179, xy_color: [0.4312, 0.3706], hs_color: [28.163, 38.431], rgb_color: [255, 203, 157] },
            { brightness: 179, xy_color: [0.3878, 0.3747], hs_color: [38.873, 27.843], rgb_color: [255, 230, 184] }
        ]
    },
    fall_harvest: {
        name: "Fall harvest", category: "Rustic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 152, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 152, xy_color: [0.3359, 0.4329], hs_color: [85.714, 32.941], rgb_color: [219, 255, 171] },
            { brightness: 152, xy_color: [0.559, 0.3908], hs_color: [29.538, 76.471], rgb_color: [255, 156, 60] },
            { brightness: 152, xy_color: [0.5094, 0.419], hs_color: [37.416, 69.804], rgb_color: [255, 188, 77] },
            { brightness: 152, xy_color: [0.4786, 0.429], hs_color: [41.481, 63.529], rgb_color: [255, 205, 93] },
            { brightness: 152, xy_color: [0.441, 0.4098], hs_color: [40.488, 48.235], rgb_color: [255, 215, 132] }
        ]
    },
    pumpkin_patch: {
        name: "Pumpkin patch", category: "Rustic", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 113, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 113, xy_color: [0.2256, 0.3165], hs_color: [189.091, 38.824], rgb_color: [156, 240, 255] },
            { brightness: 113, xy_color: [0.5374, 0.3713], hs_color: [23.19, 63.922], rgb_color: [255, 155, 92] },
            { brightness: 113, xy_color: [0.4734, 0.3664], hs_color: [22.81, 47.451], rgb_color: [255, 180, 134] },
            { brightness: 113, xy_color: [0.2694, 0.3467], hs_color: [168.214, 21.961], rgb_color: [199, 255, 244] },
            { brightness: 113, xy_color: [0.4602, 0.4061], hs_color: [37.164, 52.549], rgb_color: [255, 204, 121] }
        ]
    },

    /* ===== Winter whisper (4) ===== */
    among_the_pines: {
        name: "Among the pines", category: "Winter whisper", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 129, ct_fallback: {"color_temp_kelvin": 2740, "brightness": 129}, aliases: [],
        lights: [
            { brightness: 129, xy_color: [0.1706, 0.0855], hs_color: [243.371, 69.804], rgb_color: [87, 77, 255] },
            { brightness: 129, xy_color: [0.1929, 0.108], hs_color: [246.994, 63.922], rgb_color: [111, 92, 255] },
            { brightness: 129, xy_color: [0.3932, 0.2298], hs_color: [312.712, 46.275], rgb_color: [255, 137, 230] },
            { brightness: 129, xy_color: [0.5644, 0.3754], hs_color: [24.973, 72.549], rgb_color: [255, 147, 70] },
            { brightness: 129, xy_color: [0.4599, 0.3885], hs_color: [31.935, 48.627], rgb_color: [255, 197, 131] }
        ]
    },
    fuchsia_frost: {
        name: "Fuchsia frost", category: "Winter whisper", type: "color", source: "hue_bridge", on_bridge: true, bridge_rooms: ["Office"], brightness: 78, ct_fallback: {"color_temp_kelvin": 2890, "brightness": 78}, aliases: [],
        lights: [
            { brightness: 78, xy_color: [0.5385, 0.2899], hs_color: [350.204, 57.647], rgb_color: [255, 108, 132] },
            { brightness: 78, xy_color: [0.5241, 0.3461], hs_color: [14.468, 55.294], rgb_color: [255, 148, 114] },
            { brightness: 78, xy_color: [0.4478, 0.2843], hs_color: [341.111, 42.353], rgb_color: [255, 147, 181] },
            { brightness: 78, xy_color: [0.3732, 0.2133], hs_color: [303.529, 46.667], rgb_color: [255, 136, 248] },
            { brightness: 78, xy_color: [0.2188, 0.1328], hs_color: [251.351, 58.039], rgb_color: [135, 107, 255] }
        ]
    },
    icy_glow: {
        name: "Icy glow", category: "Winter whisper", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 153, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 153, xy_color: [0.4687, 0.3722], hs_color: [25.289, 47.451], rgb_color: [255, 185, 134] },
            { brightness: 153, xy_color: [0.5218, 0.3881], hs_color: [28.537, 64.314], rgb_color: [255, 169, 91] },
            { brightness: 153, xy_color: [0.368, 0.3739], hs_color: [47.143, 21.961], rgb_color: [255, 243, 199] },
            { brightness: 153, xy_color: [0.4722, 0.4174], hs_color: [39.06, 58.431], rgb_color: [255, 203, 106] },
            { brightness: 153, xy_color: [0.4343, 0.4121], hs_color: [42.5, 47.059], rgb_color: [255, 220, 135] }
        ]
    },
    snow_capped: {
        name: "Snow capped", category: "Winter whisper", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 141, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 141, xy_color: [0.4291, 0.3163], hs_color: [356.962, 30.98], rgb_color: [255, 176, 180] },
            { brightness: 141, xy_color: [0.1986, 0.2219], hs_color: [214.222, 52.941], rgb_color: [120, 178, 255] },
            { brightness: 141, xy_color: [0.5248, 0.4083], hs_color: [34.144, 70.98], rgb_color: [255, 177, 74] },
            { brightness: 141, xy_color: [0.2693, 0.2824], hs_color: [219.344, 23.922], rgb_color: [194, 215, 255] },
            { brightness: 141, xy_color: [0.3396, 0.2358], hs_color: [290.824, 33.333], rgb_color: [242, 170, 255] }
        ]
    },

    /* ===== Sports live (1) ===== */
    stadium: {
        name: "Stadium", category: "Sports live", type: "color", source: "hue_gallery", on_bridge: false, bridge_rooms: [], brightness: 187, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 187, xy_color: [0.2516, 0.3838], hs_color: [155.294, 33.333], rgb_color: [170, 255, 220] },
            { brightness: 187, xy_color: [0.3838, 0.5386], hs_color: [72.698, 74.118], rgb_color: [215, 255, 66] },
            { brightness: 187, xy_color: [0.1979, 0.1899], hs_color: [223.358, 53.725], rgb_color: [118, 156, 255] },
            { brightness: 187, xy_color: [0.3607, 0.4304], hs_color: [72.809, 34.902], rgb_color: [236, 255, 166] },
            { brightness: 187, xy_color: [0.3826, 0.5178], hs_color: [72.289, 65.098], rgb_color: [221, 255, 89] }
        ]
    },

    /* ===== Custom (7) ===== */
    chill: {
        name: "Chill", category: "Custom", type: "color", source: "hue_bridge_custom", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 131, ct_fallback: {"color_temp_kelvin": 3484, "brightness": 131}, aliases: [],
        lights: [
            { brightness: 131, xy_color: [0.5779, 0.2893], hs_color: [351.325, 65.098], rgb_color: [255, 89, 113] },
            { brightness: 131, xy_color: [0.5307, 0.4043], hs_color: [33.115, 71.765], rgb_color: [255, 173, 72] },
            { brightness: 131, xy_color: [0.4491, 0.4332], hs_color: [45.734, 56.078], rgb_color: [255, 221, 112] },
            { brightness: 131, xy_color: [0.3698, 0.3946], hs_color: [57.273, 25.882], rgb_color: [255, 252, 189] },
            { brightness: 131, xy_color: [0.1877, 0.267], hs_color: [199.726, 57.255], rgb_color: [109, 207, 255] }
        ]
    },
    milky_way: {
        name: "Milky way", category: "Custom", type: "color", source: "hue_bridge_custom", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 103, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 103, xy_color: [0.1979, 0.1123], hs_color: [247.875, 62.745], rgb_color: [116, 95, 255] },
            { brightness: 103, xy_color: [0.2354, 0.1407], hs_color: [256.438, 57.255], rgb_color: [149, 109, 255] },
            { brightness: 103, xy_color: [0.2239, 0.1555], hs_color: [247.385, 50.98], rgb_color: [141, 125, 255] },
            { brightness: 103, xy_color: [0.2606, 0.167], hs_color: [260.93, 50.588], rgb_color: [171, 126, 255] },
            { brightness: 103, xy_color: [0.3043, 0.2112], hs_color: [273.267, 39.608], rgb_color: [210, 154, 255] }
        ]
    },
    sunsine_raggy: {
        name: "Sunsine raggy", category: "Custom", type: "color", source: "hue_bridge_custom", on_bridge: true, bridge_rooms: ["Kitchen"], brightness: 60, ct_fallback: {"color_temp_kelvin": 2924, "brightness": 60}, aliases: [],
        lights: [
            { brightness: 60, xy_color: [0.5137, 0.39], hs_color: [29.057, 62.353], rgb_color: [255, 173, 96] },
            { brightness: 60, xy_color: [0.488, 0.3861], hs_color: [29.143, 54.902], rgb_color: [255, 183, 115] },
            { brightness: 60, xy_color: [0.42, 0.4145], hs_color: [46.071, 43.922], rgb_color: [255, 229, 143] },
            { brightness: 60, xy_color: [0.4508, 0.3788], hs_color: [29.474, 44.706], rgb_color: [255, 197, 141] },
            { brightness: 60, xy_color: [0.2231, 0.2485], hs_color: [214.444, 42.353], rgb_color: [147, 193, 255] }
        ]
    },
    new_scene1: {
        name: "New scene1", category: "Custom", type: "color", source: "hue_bridge_custom", on_bridge: true, bridge_rooms: ["Home"], brightness: 123, ct_fallback: {"color_temp_kelvin": 3257, "brightness": 123}, aliases: [],
        lights: [
            { brightness: 123, xy_color: [0.4039, 0.5239], hs_color: [67.579, 74.51], rgb_color: [231, 255, 65] },
            { brightness: 123, xy_color: [0.3842, 0.5128], hs_color: [71.779, 63.922], rgb_color: [223, 255, 92] },
            { brightness: 123, xy_color: [0.3703, 0.4553], hs_color: [72.0, 43.137], rgb_color: [233, 255, 145] },
            { brightness: 123, xy_color: [0.4621, 0.4431], hs_color: [46.125, 62.745], rgb_color: [255, 218, 95] },
            { brightness: 123, xy_color: [0.4983, 0.4534], hs_color: [45.659, 80.392], rgb_color: [255, 206, 50] }
        ]
    },
    new_scene: {
        name: "New scene", category: "Custom", type: "color", source: "hue_bridge_custom", on_bridge: true, bridge_rooms: ["Home"], brightness: 99, ct_fallback: {"color_temp_kelvin": 5587, "brightness": 99}, aliases: [],
        lights: [
            { brightness: 99, xy_color: [0.2433, 0.1426], hs_color: [259.184, 57.647], rgb_color: [155, 108, 255] },
            { brightness: 99, xy_color: [0.2568, 0.1736], hs_color: [257.561, 48.235], rgb_color: [168, 132, 255] },
            { brightness: 99, xy_color: [0.2738, 0.2277], hs_color: [251.707, 32.157], rgb_color: [189, 173, 255] },
            { brightness: 99, xy_color: [0.3447, 0.3054], hs_color: [322.5, 12.549], rgb_color: [255, 223, 243] },
            { brightness: 99, xy_color: [0.5182, 0.277], hs_color: [343.784, 58.039], rgb_color: [255, 107, 147] }
        ]
    },
    new_scene_bathroom: {
        name: "New scene", category: "Custom", type: "white", source: "hue_bridge_custom", on_bridge: true, bridge_rooms: ["Bathroom"], brightness: 227, ct_fallback: null, aliases: [],
        lights: [
            { brightness: 227, color_temp_kelvin: 3195, xy_color: [0.4235, 0.3992], hs_color: [40.189, 41.569], rgb_color: [255, 220, 149] }
        ]
    },
    malibu_pink: {
        name: "Malibu pink", category: "Custom", type: "color", source: "custom", on_bridge: false, bridge_rooms: [], brightness: 204, ct_fallback: null, aliases: ["MalibuPink"],
        lights: [
            { brightness: 204, xy_color: [0.154, 0.0799], hs_color: [235.0, 75.294], rgb_color: [63, 79, 255] },
            { brightness: 204, xy_color: [0.5573, 0.3226], hs_color: [5.714, 57.647], rgb_color: [255, 122, 108] },
            { brightness: 204, xy_color: [0.4548, 0.2433], hs_color: [327.273, 56.078], rgb_color: [255, 112, 190] }
        ]
    }
};

/* ===== Segédfüggvények ================================================== */
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const INDEX = {};
for (const id of Object.keys(SCENES)) INDEX[norm(id)] = id;              // id elsőbbséget kap
for (const [id, s] of Object.entries(SCENES)) {
    for (const key of [s.name, ...s.aliases]) INDEX[norm(key)] ??= id;      // azonos névnél az első nyer (Miami = Party vibes)
}

function findScene(nameOrId) {
    const id = INDEX[norm(nameOrId)];
    return id ? { id, ...SCENES[id] } : null;
}

// xy -> Kelvin (McCamy), csak végső tartaléknak
function xyToKelvin([x, y]) {
    const n = (x - 0.3320) / (0.1858 - y);
    return Math.round(437 * n ** 3 + 3601 * n ** 2 + 6861 * n + 5517);
}

// Színes jelenetből csak akkor számolunk Kelvint, ha a szín fehérközeli vagy meleg
function warmOrWhite(preset) {
    const [h, sat] = preset.hs_color;
    const k = xyToKelvin(preset.xy_color);
    return sat < 35 || (h >= 15 && h <= 60 && k >= 1800 && k <= 4500);
}

// A lámpa támogatott színmódjai alapján pontosan EGY színparamétert ad vissza.
// Visszatérés: { color: {...}, brightness?: n }  (brightness csak ha a CCT-tartalék sajátot ad)
function pickColor(preset, attrs, scene) {
    const modes = (attrs && attrs.supported_color_modes) || ["xy"];
    const clampK = k => Math.min(attrs?.max_color_temp_kelvin ?? 6535, Math.max(attrs?.min_color_temp_kelvin ?? 2000, k));
    if (scene.type === "white" && modes.includes("color_temp") && preset.color_temp_kelvin)
        return { color: { color_temp_kelvin: clampK(preset.color_temp_kelvin) } };
    if (modes.includes("xy")) return { color: { xy_color: preset.xy_color } };
    if (modes.includes("hs")) return { color: { hs_color: preset.hs_color } };
    if (modes.some(m => ["rgb", "rgbw", "rgbww"].includes(m))) return { color: { rgb_color: preset.rgb_color } };
    if (modes.includes("color_temp")) {
        if (preset.color_temp_kelvin) return { color: { color_temp_kelvin: clampK(preset.color_temp_kelvin) } };
        // A Hue saját tartaléka a csak-fehér lámpáknak (a Bridge palettájából)
        if (scene.ct_fallback) return { color: { color_temp_kelvin: clampK(scene.ct_fallback.color_temp_kelvin) }, brightness: scene.ct_fallback.brightness };
        if (warmOrWhite(preset)) return { color: { color_temp_kelvin: clampK(xyToKelvin(preset.xy_color)) } };
    }
    return { color: {} }; // csak fényerő
}

// HA állapotok a node-red-contrib-home-assistant-websocket globális kontextusából
function getAttrs(entityId) {
    const ha = global.get("homeassistant");
    const server = ha && Object.values(ha)[0];
    return server?.states?.[entityId]?.attributes || null;
}

/* ===== Fő logika ======================================================== */
global.set("SCENES", SCENES); // más node-ok is olvashatják

const scene = findScene(msg.scene);
if (!scene) {
    node.warn(`Ismeretlen jelenet: ${msg.scene}`);
    return null;
}
const entities = [].concat(msg.entities || []);
const out = entities.map((entity_id, i) => {
    const preset = scene.lights[i % scene.lights.length];
    const attrs = getAttrs(entity_id);
    const modes = attrs?.supported_color_modes || [];
    const pick = pickColor(preset, attrs, scene);
    const data = { ...pick.color };
    if (!modes.includes("onoff")) data.brightness = msg.brightness ?? pick.brightness ?? preset.brightness ?? scene.brightness;
    if (msg.transition != null) data.transition = msg.transition;
    return { payload: { action: "light.turn_on", target: { entity_id }, data }, scene: scene.id };
});
return [out];
