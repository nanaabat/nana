/**
 * Dood Illustrator diff + labeling (pure, no DOM, no ExtendScript).
 *
 * Illustrator has no command stream we can subscribe to from CEP, so a moment
 * is learned by comparing two canvas scans. This module turns that comparison
 * into the same vocabulary Rhino moments use (Move / Scale / Rotate / Reshape /
 * Recolor / Type / Draw / Delete / Layer / Undo) so Chronicle reads the same
 * for both hosts.
 *
 * Scan entry (one per canvas item, keyed by persistent id):
 *   { key, label, kind, geometricClass, shape, matrix[16], center[2], size[2],
 *     pointCount, formSig, radialSig, styleSig, textSig, layer, zIndex }
 */
(function (root) {
  "use strict";

  var MOVE_EPS = 1e-3;
  var SIZE_EPS = 1e-3;

  function num(v) {
    return typeof v === "number" && isFinite(v) ? v : 0;
  }

  function pairEqual(a, b, eps) {
    if (!a || !b || a.length < 2 || b.length < 2) return a === b;
    return Math.abs(num(a[0]) - num(b[0])) <= eps && Math.abs(num(a[1]) - num(b[1])) <= eps;
  }

  function matricesEqual(a, b, eps) {
    if (!a || !b || a.length !== 16 || b.length !== 16) return false;
    for (var i = 0; i < 16; i++) {
      if (Math.abs(num(a[i]) - num(b[i])) > eps) return false;
    }
    return true;
  }

  /**
   * Classify how one item changed between two scans.
   * Returns null when nothing meaningful changed.
   */
  function classifyItemChange(prev, curr) {
    if (!prev || !curr) return null;
    var moved = !pairEqual(prev.center, curr.center, MOVE_EPS);
    var resized = !pairEqual(prev.size, curr.size, SIZE_EPS);
    var countChanged = num(prev.pointCount) !== num(curr.pointCount);
    var formChanged = String(prev.formSig || "") !== String(curr.formSig || "");
    var radialChanged = String(prev.radialSig || "") !== String(curr.radialSig || "");
    var styleChanged = String(prev.styleSig || "") !== String(curr.styleSig || "");
    var textChanged = String(prev.textSig || "") !== String(curr.textSig || "");
    var layerChanged = String(prev.layer || "") !== String(curr.layer || "");
    var renamed = String(prev.label || "") !== String(curr.label || "");

    // formSig is normalized by size (scale-invariant, rotation-variant);
    // radialSig is normalized sorted distances (scale + rotation invariant).
    var geometry = null;
    if (countChanged) {
      geometry = num(curr.pointCount) > num(prev.pointCount) ? "add_anchors" : "remove_anchors";
    } else if (radialChanged) {
      geometry = "reshape";
    } else if (formChanged) {
      geometry = "rotate";
    } else if (resized) {
      geometry = "scale";
    }

    if (!moved && !geometry && !styleChanged && !textChanged && !layerChanged && !renamed) return null;

    return {
      key: curr.key,
      label: curr.label || prev.label || "object",
      moved: moved,
      geometry: geometry,
      style: styleChanged,
      text: textChanged,
      layer: layerChanged ? { from: prev.layer || "", to: curr.layer || "" } : null,
      renamed: renamed,
      oldMatrix: prev.matrix,
      newMatrix: curr.matrix,
    };
  }

  /**
   * diff(prevMap, currMap) -> { creates, removed, changes }
   * prevMap / currMap: { key: scanEntry }
   */
  function diff(prevMap, currMap) {
    prevMap = prevMap || {};
    currMap = currMap || {};
    var creates = [];
    var removed = [];
    var changes = [];
    var key;
    for (key in currMap) {
      if (!Object.prototype.hasOwnProperty.call(currMap, key)) continue;
      var curr = currMap[key];
      var prev = prevMap[key];
      if (!prev) {
        creates.push(curr);
        continue;
      }
      var change = classifyItemChange(prev, curr);
      if (change) changes.push(change);
    }
    for (key in prevMap) {
      if (!Object.prototype.hasOwnProperty.call(prevMap, key)) continue;
      if (!currMap[key]) removed.push(prevMap[key]);
    }
    return { creates: creates, removed: removed, changes: changes };
  }

  function isEmpty(d) {
    return !d || (d.creates.length === 0 && d.removed.length === 0 && d.changes.length === 0);
  }

  function createVerb(entry) {
    var kind = String(entry && entry.kind || "");
    if (kind === "TextFrame") return "Type";
    if (kind === "PlacedItem" || kind === "RasterItem") return "Place";
    if (kind === "SymbolItem") return "Symbol";
    return "Draw";
  }

  function geometryVerb(code) {
    if (code === "scale") return "Scale";
    if (code === "rotate") return "Rotate";
    if (code === "add_anchors") return "Add anchors";
    if (code === "remove_anchors") return "Remove anchors";
    if (code === "reshape") return "Reshape";
    return null;
  }

  /** Human verb for one change, in priority order Rhino users expect. */
  function changeVerb(change) {
    var verbs = [];
    if (change.geometry) verbs.push(geometryVerb(change.geometry));
    if (change.moved) verbs.push("Move");
    if (change.text) verbs.push("Type");
    if (change.style) verbs.push("Recolor");
    if (change.layer) verbs.push("Layer");
    if (change.renamed && verbs.length === 0) verbs.push("Rename");
    if (verbs.length === 0) return "Edit";
    if (verbs.length === 1) return verbs[0];
    if (verbs.length === 2) return verbs[0] + " + " + verbs[1].toLowerCase();
    return verbs[0] + " + " + (verbs.length - 1) + " more";
  }

  /** Build the moment label. Mirrors Rhino "Command: object" phrasing. */
  function buildLabel(d) {
    if (isEmpty(d)) return "Edit";
    var total = d.creates.length + d.removed.length + d.changes.length;
    if (total === 1) {
      if (d.creates.length === 1) return createVerb(d.creates[0]) + ": " + (d.creates[0].label || "object");
      if (d.removed.length === 1) return "Delete: " + (d.removed[0].label || "object");
      var c = d.changes[0];
      if (c.layer && !c.moved && !c.geometry && !c.style && !c.text) {
        return "Layer: " + (c.label || "object") + " to " + (c.layer.to || "layer");
      }
      return changeVerb(c) + ": " + (c.label || "object");
    }
    var counts = {};
    var order = [];
    function bump(verb) {
      if (!counts[verb]) {
        counts[verb] = 0;
        order.push(verb);
      }
      counts[verb]++;
    }
    d.creates.forEach(function (e) {
      bump(createVerb(e).toLowerCase());
    });
    d.changes.forEach(function (c) {
      bump(changeVerb(c).toLowerCase().split(" + ")[0]);
    });
    d.removed.forEach(function () {
      bump("delete");
    });
    var parts = order.map(function (v) {
      return v + " " + counts[v];
    });
    var sameVerb = order.length === 1;
    if (sameVerb) {
      var verb = order[0];
      return verb.charAt(0).toUpperCase() + verb.slice(1) + ": " + counts[verb] + " objects";
    }
    return "Edit (" + parts.join(", ") + ")";
  }

  /** Change classes + channels for the record (same vocabulary as Rhino). */
  function classify(d) {
    var classes = [];
    var channels = [];
    var anyMove = false;
    var anyGeometry = false;
    var anyStyle = false;
    d.changes.forEach(function (c) {
      if (c.moved) anyMove = true;
      if (c.geometry) anyGeometry = true;
      if (c.style || c.text || c.layer) anyStyle = true;
    });
    if (d.creates.length) classes.push("CREATED");
    if (d.removed.length) classes.push("REMOVED");
    if (anyMove) classes.push("MOVED");
    if (anyGeometry) classes.push("RESHAPED");
    if (anyStyle) classes.push("RESTYLED");
    if (anyMove) channels.push("spatial");
    if (d.creates.length || d.removed.length || anyGeometry) channels.push("geometry");
    if (anyStyle) channels.push("appearance");
    return { change_classes: classes, channels: channels };
  }

  /**
   * True when `next` exactly reverses `prev` (Illustrator Undo / Redo):
   * same moved keys with old/new swapped, creates <-> removed swapped, no other changes.
   */
  function isReverseOf(next, prev) {
    if (!next || !prev || isEmpty(next) || isEmpty(prev)) return false;
    if (next.creates.length !== prev.removed.length) return false;
    if (next.removed.length !== prev.creates.length) return false;
    if (next.changes.length !== prev.changes.length) return false;
    var i;
    var prevRemoved = {};
    for (i = 0; i < prev.removed.length; i++) prevRemoved[prev.removed[i].key] = true;
    for (i = 0; i < next.creates.length; i++) if (!prevRemoved[next.creates[i].key]) return false;
    var prevCreated = {};
    for (i = 0; i < prev.creates.length; i++) prevCreated[prev.creates[i].key] = true;
    for (i = 0; i < next.removed.length; i++) if (!prevCreated[next.removed[i].key]) return false;
    var prevByKey = {};
    for (i = 0; i < prev.changes.length; i++) prevByKey[prev.changes[i].key] = prev.changes[i];
    for (i = 0; i < next.changes.length; i++) {
      var n = next.changes[i];
      var p = prevByKey[n.key];
      if (!p) return false;
      if (n.moved !== p.moved) return false;
      if (n.moved && !matricesEqual(n.newMatrix, p.oldMatrix, MOVE_EPS)) return false;
      if (Boolean(n.geometry) !== Boolean(p.geometry)) return false;
      if (n.style !== p.style || n.text !== p.text) return false;
    }
    return true;
  }

  function cloneMap(map) {
    var out = {};
    if (!map) return out;
    for (var k in map) {
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      out[k] = map[k];
    }
    return out;
  }

  function selfTest() {
    var errors = [];
    function expect(cond, msg) {
      if (!cond) errors.push(msg);
    }
    function entry(key, center, size, extra) {
      var e = {
        key: key,
        label: key,
        kind: "PathItem",
        matrix: [1, 0, 0, center[0], 0, 1, 0, center[1], 0, 0, 1, 0, 0, 0, 0, 1],
        center: center,
        size: size,
        pointCount: 4,
        formSig: "f1",
        radialSig: "r1",
        styleSig: "s1",
        textSig: "",
        layer: "Layer 1",
      };
      for (var k in extra || {}) e[k] = extra[k];
      return e;
    }
    var a = { rect: entry("rect", [0, 0], [10, 10]) };
    var moved = { rect: entry("rect", [5, 0], [10, 10]) };
    var d1 = diff(a, moved);
    expect(d1.changes.length === 1 && d1.changes[0].moved && !d1.changes[0].geometry, "pure move detected");
    expect(buildLabel(d1) === "Move: rect", "move label, got " + buildLabel(d1));

    var scaled = { rect: entry("rect", [0, 0], [20, 20]) };
    var d2 = diff(a, scaled);
    expect(d2.changes[0].geometry === "scale", "scale detected, got " + d2.changes[0].geometry);
    expect(buildLabel(d2) === "Scale: rect", "scale label");

    var rotated = { rect: entry("rect", [0, 0], [14.1, 14.1], { formSig: "f3" }) };
    var d3 = diff(a, rotated);
    expect(d3.changes[0].geometry === "rotate", "rotate detected (radial same, form changed)");

    var bent = { rect: entry("rect", [0, 0], [10, 10], { formSig: "f5", radialSig: "r5" }) };
    var d3b = diff(a, bent);
    expect(d3b.changes[0].geometry === "reshape", "reshape detected (radial changed)");

    var reshaped = { rect: entry("rect", [0, 0], [10, 12], { formSig: "f4", radialSig: "r9", pointCount: 5 }) };
    var d4 = diff(a, reshaped);
    expect(d4.changes[0].geometry === "add_anchors", "anchor add detected");

    var recolored = { rect: entry("rect", [0, 0], [10, 10], { styleSig: "s2" }) };
    var d5 = diff(a, recolored);
    expect(buildLabel(d5) === "Recolor: rect", "recolor label, got " + buildLabel(d5));
    expect(classify(d5).change_classes.indexOf("RESTYLED") >= 0, "restyled class");

    var withNew = cloneMap(a);
    withNew.circle = entry("circle", [30, 30], [8, 8]);
    var d6 = diff(a, withNew);
    expect(buildLabel(d6) === "Draw: circle", "draw label, got " + buildLabel(d6));
    var d7 = diff(withNew, a);
    expect(buildLabel(d7) === "Delete: circle", "delete label");
    expect(isReverseOf(d7, d6), "delete reverses draw (undo)");

    var d8 = diff(moved, a);
    expect(isReverseOf(d8, d1), "move back reverses move (undo)");
    expect(!isReverseOf(d5, d1), "recolor does not reverse move");

    var multi = cloneMap(moved);
    multi.circle = entry("circle", [30, 30], [8, 8]);
    var d9 = diff(a, multi);
    expect(/^Edit \(/.test(buildLabel(d9)), "mixed label uses Edit (...), got " + buildLabel(d9));

    expect(isEmpty(diff(a, a)), "identical scans yield empty diff");
    return { ok: errors.length === 0, errors: errors };
  }

  var api = {
    diff: diff,
    isEmpty: isEmpty,
    buildLabel: buildLabel,
    classify: classify,
    classifyItemChange: classifyItemChange,
    isReverseOf: isReverseOf,
    matricesEqual: matricesEqual,
    cloneMap: cloneMap,
    selfTest: selfTest,
  };

  root.DoodDiff = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
