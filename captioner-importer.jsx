/**
 * Caption Importer for Adobe After Effects 2026
 * ===============================================
 *
 * Reads an ElevenLabs caption JSON file (or any JSON with segments[]
 * containing start/end/text in seconds) and imports every segment
 * as a timed text layer on the After Effects timeline.
 *
 * Features
 *   • Native file browser — pick any JSON file from anywhere
 *   • Creates a new composition or adds to the active one
 *   • Each segment → one text layer with correct in/out point
 *   • Optional word-by-word layers for granular timing (no segment layers)
 *   • Composition markers at segment boundaries
 *   • Centred, styled text — no background, no existing layers removed
 *
 * Usage
 *   After Effects  →  File  →  Scripts  →  Run Script File…  →  pick this file
 *   Enable "Allow Scripts to Write Files and Access Network"
 *   in Preferences > General if needed.
 */

// ========================================================================
//  JSON Polyfill  (for AE builds that lack native JSON)
//  From json2.js by Douglas Crockford  —  public domain
// ========================================================================
if (typeof JSON !== "object") {
    JSON = {};
}

(function () {
    "use strict";

    function f(n) {
        return n < 10 ? "0" + n : n;
    }

    function quote(string) {
        var i, c, o = "";
        for (i = 0; i < string.length; i++) {
            c = string.charCodeAt(i);
            if (c < 32) {
                o += "\\u" + f((c >> 12) & 15) + f((c >> 8) & 15) +
                      f((c >> 4) & 15) + f(c & 15);
            } else if (c === 34 || c === 92) {
                o += "\\" + String.fromCharCode(c);
            } else {
                o += string.charAt(i);
            }
        }
        return '"' + o + '"';
    }

    function str(key, holder) {
        var i, k, v, length, mind = gap,
            partial, value = holder[key];
        if (value && typeof value === "object" && typeof value.toJSON === "function") {
            value = value.toJSON(key);
        }
        if (typeof value === "string") {
            return quote(value);
        }
        if (typeof value === "number") {
            return isFinite(value) ? String(value) : "null";
        }
        if (typeof value === "boolean" || value === null) {
            return String(value);
        }
        if (typeof value === "object") {
            if (!value) return "null";
            gap += indent;
            partial = [];
            if (Object.prototype.toString.apply(value) === "[object Array]") {
                length = value.length;
                for (i = 0; i < length; i += 1) {
                    partial[i] = str(i, value) || "null";
                }
                v = partial.length === 0 ? "[]" :
                    gap ? "[\n" + gap + partial.join(",\n" + gap) + "\n" + mind + "]" :
                          "[" + partial.join(",") + "]";
                gap = mind;
                return v;
            }
            if (rep && typeof rep === "object") {
                length = rep.length;
                for (i = 0; i < length; i += 1) {
                    if (typeof rep[i] === "string") {
                        k = rep[i];
                        v = str(k, value);
                        if (v) {
                            partial.push(quote(k) + (gap ? ": " : ":") + v);
                        }
                    }
                }
            } else {
                for (k in value) {
                    if (Object.prototype.hasOwnProperty.call(value, k)) {
                        v = str(k, value);
                        if (v) {
                            partial.push(quote(k) + (gap ? ": " : ":") + v);
                        }
                    }
                }
            }
            v = partial.length === 0 ? "{}" :
                gap ? "{\n" + gap + partial.join(",\n" + gap) + "\n" + mind + "}" :
                      "{" + partial.join(",") + "}";
            gap = mind;
            return v;
        }
    }

    var cx = /[\u0000\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;
    var escapable = /[\\\"\x00-\x1f\x7f-\x9f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;
    var gap, indent, rep;

    if (typeof JSON.stringify !== "function") {
        JSON.stringify = function (value, replacer, space) {
            var i;
            gap = "";
            indent = "";
            if (typeof space === "number") {
                for (i = 0; i < space; i += 1) { indent += " "; }
            } else if (typeof space === "string") {
                indent = space;
            }
            rep = replacer;
            if (replacer && typeof replacer !== "function" && (typeof replacer !== "object" || typeof replacer.length !== "number")) {
                throw new Error("JSON.stringify");
            }
            return str("", {"": value});
        };
    }

    if (typeof JSON.parse !== "function") {
        JSON.parse = function (text, reviver) {
            var j;
            function walk(holder, key) {
                var k, v, value = holder[key];
                if (value && typeof value === "object") {
                    for (k in value) {
                        if (Object.prototype.hasOwnProperty.call(value, k)) {
                            v = walk(value, k);
                            if (v !== undefined) {
                                value[k] = v;
                            } else {
                                delete value[k];
                            }
                        }
                    }
                }
                return reviver.call(holder, key, value);
            }

            text = String(text);
            cx.lastIndex = 0;
            if (cx.test(text)) {
                text = text.replace(cx, function (a) {
                    return "\\u" + ("0000" + a.charCodeAt(0).toString(16)).slice(-4);
                });
            }
            if (/^[\],:{}\s]*$/.test(text.replace(/\\(?:["\\\/bfnrtu]|u[0-9a-fA-F]{4})/g, "@")
                .replace(/"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g, "]")
                .replace(/(?:^|:|,)(?:\s*\[)+/g, ""))) {
                j = eval("(" + text + ")");
                return typeof reviver === "function" ? walk({"": j}, "") : j;
            }
            throw new SyntaxError("JSON.parse");
        };
    }
}());


// ========================================================================
//  .trim() polyfill  —  some ExtendScript builds lack String.prototype.trim
// ========================================================================
if (typeof String.prototype.trim !== "function") {
    String.prototype.trim = function () {
        return this.replace(/^[\s\u00a0]+|[\s\u00a0]+$/g, "");
    };
}


// ========================================================================
//  Main Script
// ========================================================================

(function captionImporter() {

    // -----------------------------------------------------------------------
    //  Configuration  —  tweak these to taste
    // -----------------------------------------------------------------------
    var CFG = {
        compWidth:      1920,
        compHeight:     1080,
        compFrameRate:  30,
        pixelAspect:    1.0,
        fontSize:       64,
        fontFamily:     "Arial",
        textColor:      [0.95, 0.95, 0.95],

        layerOffset:    0,             // seconds to shift all layers
        addMarkers:     true,
        defaultCompName: "Captions Import"
    };

    // ── helper: check AE project is open ──
    if (!app.project) {
        alert("Please open or create an After Effects project first.");
        return null;
    }

    // ====================================================================
    //  1.  Native file browser  —  user picks any JSON file
    // ====================================================================
    var srcFile = File.openDialog(
        "Select a caption JSON file",
        "JSON files:*.json;All files:*"
    );

    if (!srcFile) {
        // user cancelled
        return null;
    }

    // ====================================================================
    //  2.  Read & parse the JSON
    // ====================================================================
    srcFile.open("r");
    var jsonStr = srcFile.read();
    srcFile.close();

    if (jsonStr === "" || jsonStr === undefined) {
        alert("The selected file is empty:\n" + srcFile.fsName);
        return null;
    }

    var captionData;
    try {
        captionData = JSON.parse(jsonStr);
    } catch (e) {
        alert(
            "Failed to parse JSON.\n\n" +
            "File: " + srcFile.fsName + "\n" +
            "Error: " + (e.message || e)
        );
        return null;
    }

    var segments = captionData.segments;
    if (!segments || segments.length === 0) {
        alert("The JSON file contains no 'segments' array.\n" + srcFile.fsName);
        return null;
    }

    // ── compute summary for the options dialog ──
    var lastEnd = 0;
    var totalWordCount = 0;
    for (var s = 0; s < segments.length; s++) {
        var seg = segments[s];
        if (seg.end > lastEnd) lastEnd = seg.end;
        if (seg.words) totalWordCount += seg.words.length;
    }

    // ====================================================================
    //  3.  Options dialog
    // ====================================================================
    var dlg = new Window("dialog", "Caption Importer — Import to Timeline");
    dlg.orientation = "column";
    dlg.alignChildren = "fill";
    dlg.spacing = 10;
    dlg.margins = 16;

    // -- File info --
    var infoGroup = dlg.add("panel", undefined, "Source file");
    infoGroup.orientation = "column";
    infoGroup.alignChildren = "left";
    infoGroup.margins = [12, 16, 12, 12];
    infoGroup.spacing = 4;
    infoGroup.add("statictext", undefined, srcFile.name);
    var summaryLine = infoGroup.add(
        "statictext",
        undefined,
        "Segments: " + segments.length +
        "  |  Words: " + totalWordCount +
        "  |  Duration: " + lastEnd.toFixed(1) + "s" +
        "  |  Language: " + (captionData.language || "?")
    );
    summaryLine.alignment = "fill";

    // -- Options --
    var optsGroup = dlg.add("panel", undefined, "Import options");
    optsGroup.orientation = "column";
    optsGroup.alignChildren = "left";
    optsGroup.margins = [12, 16, 12, 12];
    optsGroup.spacing = 8;

    var wordCheck   = optsGroup.add(
        "checkbox",
        undefined,
        "Create word-by-word layers (gold, below centre)"
    );
    wordCheck.value = false;

    var markerCheck = optsGroup.add(
        "checkbox",
        undefined,
        "Add composition markers at segment boundaries"
    );
    markerCheck.value = CFG.addMarkers;

    var fpsGroup = optsGroup.add("group");
    fpsGroup.orientation = "row";
    fpsGroup.alignChildren = "center";
    fpsGroup.add("statictext", undefined, "Comp frame rate:");
    var fpsInput = fpsGroup.add("edittext", undefined, String(CFG.compFrameRate));
    fpsInput.characters = 6;

    // -- Buttons --
    var btnGroup = dlg.add("group");
    btnGroup.alignment = "center";
    btnGroup.spacing = 12;

    var importBtn = btnGroup.add("button", undefined, "Import into Timeline");
    importBtn.preferredSize.width = 170;
    var cancelBtn = btnGroup.add("button", undefined, "Cancel");

    var userChoice = null;

    importBtn.onClick = function () {
        var fps = parseFloat(fpsInput.text);
        if (isNaN(fps) || fps <= 0) {
            alert("Frame rate must be a positive number.");
            return;
        }
        userChoice = {
            wordLayers: wordCheck.value,
            markers:    markerCheck.value,
            fps:        fps
        };
        dlg.close();
    };
    cancelBtn.onClick = function () { dlg.close(); };

    dlg.show();
    if (!userChoice) return null;  // cancelled

    // ====================================================================
    //  4.  Calculate comp duration
    // ====================================================================
    var compDuration = lastEnd + 0.5;

    // ====================================================================
    //  5.  Create or use existing composition
    // ====================================================================
    var comp, compName, isNewComp;

    // In word-by-word mode, add captions to the currently active comp
    // so existing layers (video, audio, etc.) stay untouched.
    if (userChoice.wordLayers &&
        app.project.activeItem !== null &&
        app.project.activeItem instanceof CompItem) {
        comp      = app.project.activeItem;
        compName  = comp.name;
        isNewComp = false;
        // Extend comp duration if needed to fit all captions
        if (comp.duration < compDuration) {
            comp.duration = compDuration;
        }
    } else {
        compName  = srcFile.name.replace(/\.json$/i, "") || CFG.defaultCompName;
        comp      = app.project.items.addComp(
            compName,
            CFG.compWidth,
            CFG.compHeight,
            CFG.pixelAspect,
            compDuration,
            userChoice.fps
        );
        comp.time = 0;
        isNewComp = true;
    }

    // ====================================================================
    //  6.  Composition markers at segment boundaries
    // ====================================================================
    if (userChoice.markers) {
        var markerTimes = {};
        for (var mi = 0; mi < segments.length; mi++) {
            var ms = segments[mi];
            var label = "Segment " + (mi + 1) + ": " + String(ms.text || "").substring(0, 40);
            var marker = new MarkerValue(label);
            if (!markerTimes[ms.start]) {
                comp.markerProperty.setValueAtTime(ms.start, marker);
                markerTimes[ms.start] = true;
            }
        }
    }

    // ====================================================================
    //  7.  Create text layers
    // ====================================================================
    var layersCreated    = 0;
    var wordLayersMade   = 0;

    for (var si = 0; si < segments.length; si++) {
        var seg = segments[si];
        var startTime = seg.start + CFG.layerOffset;
        var endTime   = seg.end   + CFG.layerOffset;
        var duration  = endTime - startTime;
        var text      = String(seg.text || "").trim();

        if (duration <= 0 || text === "") continue;

        // ── segment text layer  (skipped in word-by-word mode) ──
        if (!userChoice.wordLayers) {
            var segLayer = comp.layers.addText(text);
            segLayer.name = "Caption " + (si + 1);

            if (startTime < 0) startTime = 0;
            segLayer.inPoint  = startTime;
            segLayer.outPoint = endTime;

            // style
            var td = segLayer.property("Source Text").value;
            td.resetCharStyle();
            td.font           = CFG.fontFamily;
            td.fontSize       = CFG.fontSize;
            td.fillColor      = CFG.textColor;
            td.justification  = ParagraphJustification.CENTER_JUSTIFY;

            // shrink long text a bit
            if (text.length > 50) {
                td.fontSize = Math.max(CFG.fontSize * 0.75, 32);
            }
            segLayer.property("Source Text").setValue(td);

            // centre in frame (use actual comp size, not CFG, in case of existing comp)
            var pos = segLayer.property("Position").value;
            pos[0] = comp.width / 2;
            pos[1] = comp.height / 2;
            segLayer.property("Position").setValue(pos);

            layersCreated++;
        }

        // ── word-by-word layers ──
        if (userChoice.wordLayers && seg.words && seg.words.length > 0) {
            var words = seg.words;
            for (var wi = 0; wi < words.length; wi++) {
                var w = words[wi];
                var ws = (w.start !== undefined ? w.start : startTime) + CFG.layerOffset;
                var we = (w.end   !== undefined ? w.end   : endTime)   + CFG.layerOffset;
                if (ws < 0) ws = 0;
                var wd = we - ws;
                var wt = String(w.word || "").trim();
                if (wd <= 0 || wt === "") continue;

                var wordLayer = comp.layers.addText(wt);
                wordLayer.name = "Word " + (si + 1) + "." + (wi + 1);

                wordLayer.inPoint  = ws;
                wordLayer.outPoint = we;

                var wtd = wordLayer.property("Source Text").value;
                wtd.resetCharStyle();
                wtd.font           = CFG.fontFamily;
                wtd.fontSize       = CFG.fontSize * 0.55;
                wtd.fillColor      = [1, 0.85, 0.2];   // gold
                wtd.justification  = ParagraphJustification.CENTER_JUSTIFY;
                wordLayer.property("Source Text").setValue(wtd);

                var wpos = wordLayer.property("Position").value;
                wpos[0] = comp.width / 2;
                wpos[1] = comp.height * 0.65;
                wordLayer.property("Position").setValue(wpos);

                wordLayersMade++;
            }
        }
    }

    // ====================================================================
    //  8.  Show result & open comp
    // ====================================================================
    var msg =
        "✅ Import complete!\n\n" +
        "Composition:     " + compName + "\n" +
        "Duration:        " + compDuration.toFixed(2) + "s at " +
                             userChoice.fps.toFixed(1) + " fps\n" +
        (isNewComp ? "New comp created" : "Added to existing comp") + "\n";

    if (layersCreated > 0) {
        msg += "Segment layers:  " + layersCreated + "\n";
    }
    if (wordLayersMade > 0) {
        msg += "Word layers:     " + wordLayersMade + "\n";
    }
    msg += "\nExisting layers were not modified.";

    if (isNewComp) {
        comp.openInViewer();
    }
    alert(msg);

    return comp;
})();
