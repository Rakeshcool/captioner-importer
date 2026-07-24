/**
 * Caption Importer for Adobe After Effects 2026
 * ===============================================
 *
 * Reads caption files (.json / .srt / .vtt / .tsv) and imports every
 * segment as a timed text layer on the After Effects timeline.
 *
 * Features
 *   • Native file browser — pick any caption file (JSON / SRT / VTT / TSV)
 *   • Creates a new composition or adds to the active one
 *   • Each segment → one text layer with correct in/out point
 *   • Word-by-word layers for JSON files with word-level data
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

    // ————————————————————————————————
    //  Format parsers  (SRT, VTT, TSV)
    // ————————————————————————————————

    function getFileExt(path) {
        var parts = String(path).split(".");
        return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
    }

    // Shared timestamp → seconds  (works with both SRT commas & VTT dots)
    function parseStamp(stamp) {
        var s = String(stamp).replace(",", ".").trim();
        var parts = s.split(":");
        if (parts.length === 3) {
            return parseInt(parts[0], 10) * 3600 +
                   parseInt(parts[1], 10) * 60 +
                   parseFloat(parts[2]);
        }
        if (parts.length === 2) {
            return parseInt(parts[0], 10) * 60 +
                   parseFloat(parts[1]);
        }
        return parseFloat(s);
    }

    // ── SRT ──
    function parseSRT(content) {
        content = String(content).replace(/\r\n/g, "\n");
        var blocks = content.split(/\n\n+/);
        var out = [];
        for (var b = 0; b < blocks.length; b++) {
            var block = String(blocks[b]).trim();
            if (block === "") continue;
            var lines = block.split("\n");
            var timeLine = "";
            var textLines = [];
            var found = false;
            for (var li = 0; li < lines.length; li++) {
                if (String(lines[li]).indexOf("-->") !== -1) {
                    timeLine = lines[li];
                    found = true;
                } else if (found) {
                    textLines.push(lines[li]);
                }
            }
            if (!found) continue;
            var parts = String(timeLine).split("-->", 2);
            if (parts.length < 2) continue;
            var st = parseStamp(parts[0]);
            var en = parseStamp(parts[1]);
            if (en > st) {
                out.push({ start: st, end: en, text: textLines.join("\n").trim() });
            }
        }
        return out;
    }

    // ── VTT ──
    function parseVTT(content) {
        content = String(content).replace(/\r\n/g, "\n");
        var blocks = content.split(/\n\n+/);
        var out = [];
        for (var b = 0; b < blocks.length; b++) {
            var block = String(blocks[b]).trim();
            if (block === "" || block.indexOf("WEBVTT") === 0) continue;
            var lines = block.split("\n");
            var timeLine = "";
            var textLines = [];
            var found = false;
            for (var li = 0; li < lines.length; li++) {
                if (String(lines[li]).indexOf("-->") !== -1) {
                    timeLine = lines[li];
                    found = true;
                } else if (found) {
                    textLines.push(lines[li]);
                }
            }
            if (!found) continue;
            var parts = String(timeLine).split("-->", 2);
            if (parts.length < 2) continue;
            var st = parseStamp(parts[0]);
            var en = parseStamp(parts[1]);
            if (en > st) {
                out.push({ start: st, end: en, text: textLines.join("\n").trim() });
            }
        }
        return out;
    }

    // ── TSV  (tab-separated: start_ms \t end_ms \t text) ──
    function parseTSV(content) {
        content = String(content).replace(/\r\n/g, "\n").trim();
        var lines = content.split("\n");
        var out = [];
        for (var i = 0; i < lines.length; i++) {
            var line = String(lines[i]).trim();
            if (line === "") continue;
            // Skip header row if it starts with "start"
            if (i === 0 && /^start\s/i.test(line)) continue;
            var cols = String(line).split("\t");
            if (cols.length < 3) {
                cols = String(line).split(/\s+/);
            }
            if (cols.length >= 3) {
                var startMS = parseFloat(String(cols[0]).trim());
                var endMS   = parseFloat(String(cols[1]).trim());
                var text    = cols.slice(2).join(" ").trim();
                if (!isNaN(startMS) && !isNaN(endMS) && text !== "") {
                    out.push({ start: startMS / 1000, end: endMS / 1000, text: text });
                }
            }
        }
        return out;
    }

    // ── comma split helper ──
    // Splits text at commas into sub-segments with timing proportional
    // to each part's character count relative to the full text.
    function splitAtCommas(text, startTime, endTime) {
        var parts = text.split(",");
        if (parts.length <= 1) return null;

        // Trim whitespace from each part and count meaningful chars
        var trimmed = [];
        var charCounts = [];
        var totalChars = 0;
        for (var si = 0; si < parts.length; si++) {
            var t = parts[si].trim();
            if (t === "") continue;
            trimmed.push(t);
            // use a weighted count so shorter parts still get fair time
            var c = t.length;
            charCounts.push(c);
            totalChars += c;
        }
        if (trimmed.length <= 1) return null;

        var duration = endTime - startTime;
        var result = [];
        var currentTime = startTime;

        for (var si = 0; si < trimmed.length; si++) {
            var proportion = charCounts[si] / totalChars;
            var partDuration = duration * proportion;
            var partEnd = (si === trimmed.length - 1)
                ? endTime
                : currentTime + partDuration;
            result.push({
                text:  trimmed[si],
                start: currentTime,
                end:   partEnd
            });
            currentTime = partEnd;
        }
        return result;
    }

    // ====================================================================
    //  1.  Native file browser  —  user picks any JSON file
    // ====================================================================
    var srcFile = File.openDialog(
        "Select a caption file",
        "Caption files:*.json;*.srt;*.vtt;*.tsv;All files:*"
    );

    if (!srcFile) {
        // user cancelled
        return null;
    }

    // ====================================================================
    //  2.  Read & detect file format, then parse
    // ====================================================================
    srcFile.open("r");
    var rawContent = srcFile.read();
    srcFile.close();

    if (rawContent === "" || rawContent === undefined) {
        alert("The selected file is empty:\n" + srcFile.fsName);
        return null;
    }

    var ext      = getFileExt(srcFile.name);
    var segments = null;
    var captionData = null;   // non-null only for JSON (carries language, words)

    if (ext === "json") {
        try {
            captionData = JSON.parse(rawContent);
        } catch (e) {
            alert("Failed to parse JSON:\n" + srcFile.fsName + "\n" + (e.message || e));
            return null;
        }
        if (captionData && captionData.segments && captionData.segments.length > 0) {
            segments = captionData.segments;
        }
    } else if (ext === "srt") {
        segments = parseSRT(rawContent);
    } else if (ext === "vtt") {
        segments = parseVTT(rawContent);
    } else if (ext === "tsv") {
        segments = parseTSV(rawContent);
    } else {
        // Unknown extension — try JSON as a last resort
        try {
            captionData = JSON.parse(rawContent);
            if (captionData && captionData.segments && captionData.segments.length > 0) {
                segments = captionData.segments;
            }
        } catch (e2) { /* not JSON either */ }
        if (!segments) {
            alert(
                "Unsupported file format.\n\n" +
                "Supported:  .json  .srt  .vtt  .tsv\n" +
                "File: " + srcFile.fsName
            );
            return null;
        }
    }

    if (!segments || segments.length === 0) {
        alert("No caption segments found in:\n" + srcFile.fsName);
        return null;
    }

    // ── compute summary for the options dialog ──
    var lastEnd = 0;
    var totalWordCount = 0;
    var hasWords = false;
    for (var s = 0; s < segments.length; s++) {
        var seg = segments[s];
        if (seg.end > lastEnd) lastEnd = seg.end;
        if (seg.words) { totalWordCount += seg.words.length; hasWords = true; }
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

    var summaryStr =
        "Segments: " + segments.length +
        "  |  Duration: " + lastEnd.toFixed(1) + "s" +
        "  |  Format: " + ext.toUpperCase();
    if (hasWords) {
        summaryStr += "  |  Words: " + totalWordCount;
    }
    if (captionData && captionData.language) {
        summaryStr += "  |  Language: " + captionData.language;
    }
    var summaryLine = infoGroup.add("statictext", undefined, summaryStr);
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
        "Create word-by-word layers (JSON files only, gold below centre)"
    );
    wordCheck.value = false;
    // Word-by-word only available for JSON with word-level data
    if (!hasWords) {
        wordCheck.enabled = false;
    }

    var commaCheck  = optsGroup.add(
        "checkbox",
        undefined,
        "Split text at commas (create separate layers with proportional timing)"
    );
    commaCheck.value = false;
    // Comma split only makes sense when NOT doing word-by-word
    wordCheck.onClick = function () {
        if (wordCheck.value) {
            commaCheck.value = false;
            commaCheck.enabled = false;
        } else {
            commaCheck.enabled = true;
        }
    };
    commaCheck.onClick = function () {
        if (commaCheck.value) {
            wordCheck.value = false;
            wordCheck.enabled = false;
        } else if (hasWords) {
            wordCheck.enabled = true;
        }
    };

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
            wordLayers:    wordCheck.value,
            splitCommas:   commaCheck.value,
            markers:       markerCheck.value,
            fps:           fps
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

    // Add captions to the currently active comp when using word-by-word
    // or comma-split mode, so existing layers (video, audio, etc.)
    // stay untouched.
    if ((userChoice.wordLayers || userChoice.splitCommas) &&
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
        compName  = srcFile.name.replace(/\.(json|srt|vtt|tsv)$/i, "") || CFG.defaultCompName;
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
            // ── comma-split sub-layers ──
            var subLayers = null;
            if (userChoice.splitCommas) {
                subLayers = splitAtCommas(text, startTime, endTime);
            }

            if (subLayers && subLayers.length > 0) {
                // Create one layer per comma-split part
                for (var subi = 0; subi < subLayers.length; subi++) {
                    var sub = subLayers[subi];
                    var subLayer = comp.layers.addText(sub.text);
                    subLayer.name = "Caption " + (si + 1) + "." + (subi + 1);

                    var subStart = Math.max(sub.start, 0);
                    subLayer.inPoint  = subStart;
                    subLayer.outPoint = sub.end;

                    var std = subLayer.property("Source Text").value;
                    std.resetCharStyle();
                    std.font           = CFG.fontFamily;
                    std.fontSize       = CFG.fontSize;
                    std.fillColor      = CFG.textColor;
                    std.justification  = ParagraphJustification.CENTER_JUSTIFY;

                    if (sub.text.length > 50) {
                        std.fontSize = Math.max(CFG.fontSize * 0.75, 32);
                    }
                    subLayer.property("Source Text").setValue(std);

                    var subPos = subLayer.property("Position").value;
                    subPos[0] = comp.width / 2;
                    subPos[1] = comp.height / 2;
                    subLayer.property("Position").setValue(subPos);

                    layersCreated++;
                }
            } else {
                // Original single-segment layer
                var segLayer = comp.layers.addText(text);
                segLayer.name = "Caption " + (si + 1);

                if (startTime < 0) startTime = 0;
                segLayer.inPoint  = startTime;
                segLayer.outPoint = endTime;

                var td = segLayer.property("Source Text").value;
                td.resetCharStyle();
                td.font           = CFG.fontFamily;
                td.fontSize       = CFG.fontSize;
                td.fillColor      = CFG.textColor;
                td.justification  = ParagraphJustification.CENTER_JUSTIFY;

                if (text.length > 50) {
                    td.fontSize = Math.max(CFG.fontSize * 0.75, 32);
                }
                segLayer.property("Source Text").setValue(td);

                var pos = segLayer.property("Position").value;
                pos[0] = comp.width / 2;
                pos[1] = comp.height / 2;
                segLayer.property("Position").setValue(pos);

                layersCreated++;
            }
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
