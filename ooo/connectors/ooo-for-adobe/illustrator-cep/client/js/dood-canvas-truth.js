/**
 * Dood canvas truth for Illustrator (pure state, no DOM).
 *
 * Same invariant as Rhino Dood 1.8.52: the panel keeps ONE variable for
 * "which moment the real canvas IS" (workingRecordId). Every "am I already
 * there" check asks that variable, never the timeline head. The Rhino bug
 * class this prevents: Land at a past moment, then click the tip Seal and the
 * host says "already there" while un-hiding the past geometry.
 *
 *   timelineHead     - Core tip of the timeline
 *   workingRecordId  - record the visible Working geometry is (null = same as head)
 *   stage            - Echo stage: Working hidden, tagged preview duplicates visible
 *   hereRecordId     - sticky "Here" (clicked) moment while the stage is up
 *
 * Rules
 *   1. Preview / hover / click never change workingRecordId; they only touch stage.
 *   2. Only Land (explicit or lazy on first edit) and a recorded edit set workingRecordId.
 *   3. Seal never Lands and never changes workingRecordId.
 *   4. Clearing the stage restores Working; workingRecordId is untouched.
 */
(function (root) {
  "use strict";

  var RULE =
    "Canvas truth: workingRecordId names the moment the real canvas is. Preview never writes it; " +
    "only Land or a recorded edit does. Seal never Lands.";

  function create() {
    return {
      timelineHead: null,
      workingRecordId: null,
      stage: { up: false, recordId: null, label: null, hiddenKeys: [], previewCount: 0 },
      hereRecordId: null,
      hoverRecordId: null,
    };
  }

  function workingRecordIdOrHead(s) {
    return s.workingRecordId || s.timelineHead || null;
  }

  function workingIs(s, recordId) {
    if (!recordId) return false;
    var w = workingRecordIdOrHead(s);
    return Boolean(w) && w === recordId;
  }

  function workingIsTip(s) {
    return !s.workingRecordId || s.workingRecordId === s.timelineHead;
  }

  /** Record the canvas now shows (after Land or a recorded edit). Stage flags drop. */
  function setCanvasWorking(s, recordId) {
    s.workingRecordId = recordId && recordId !== s.timelineHead ? recordId : null;
    s.stage = { up: false, recordId: null, label: null, hiddenKeys: [], previewCount: 0 };
    s.hereRecordId = null;
    s.hoverRecordId = null;
  }

  /** A new record was accepted by Core: head moves, canvas is that head. */
  function onRecorded(s, newHead) {
    s.timelineHead = newHead || s.timelineHead;
    s.workingRecordId = null;
    s.stage = { up: false, recordId: null, label: null, hiddenKeys: [], previewCount: 0 };
    s.hereRecordId = null;
    s.hoverRecordId = null;
  }

  /** History refresh may move the head (other host / flushed journal). Working stays what it was. */
  function onHeadRefreshed(s, head) {
    if (!head) return;
    var wasTip = workingIsTip(s);
    var previous = s.timelineHead;
    s.timelineHead = head;
    if (wasTip && previous && previous !== head) {
      // Canvas was the old tip; it is now a past record until the next edit or Land.
      s.workingRecordId = previous;
    }
  }

  function setStage(s, recordId, label, hiddenKeys, previewCount, sticky) {
    s.stage = {
      up: true,
      recordId: recordId,
      label: label || recordId,
      hiddenKeys: hiddenKeys || [],
      previewCount: previewCount || 0,
    };
    if (sticky) s.hereRecordId = recordId;
    s.hoverRecordId = sticky ? null : recordId;
  }

  function clearStageFlags(s) {
    s.stage = { up: false, recordId: null, label: null, hiddenKeys: [], previewCount: 0 };
    s.hereRecordId = null;
    s.hoverRecordId = null;
  }

  /** What the user currently sees. */
  function viewingRecordId(s) {
    if (s.stage.up) return s.stage.recordId;
    return workingRecordIdOrHead(s);
  }

  /** True when showing `recordId` needs no stage at all (canvas already is it). */
  function canvasAlreadyShows(s, recordId) {
    return !s.stage.up && workingIs(s, recordId);
  }

  /** Land button state: enabled only when the viewed moment is not the Working geometry. */
  function landNeeded(s) {
    var v = viewingRecordId(s);
    return Boolean(v) && !workingIs(s, v);
  }

  function selfTest() {
    var errors = [];
    function expect(cond, msg) {
      if (!cond) errors.push(msg);
    }
    var s = create();
    s.timelineHead = "tip";
    expect(workingIsTip(s) && workingIs(s, "tip"), "fresh session: canvas is tip");
    expect(canvasAlreadyShows(s, "tip"), "tip needs no stage");
    expect(!landNeeded(s), "no Land needed at tip");

    setStage(s, "past", "STEP", ["a", "b"], 2, true);
    expect(viewingRecordId(s) === "past", "stage shows past");
    expect(workingIs(s, "tip"), "stage does not move working");
    expect(landNeeded(s), "Land offered while staging past");
    expect(s.hereRecordId === "past", "click is sticky Here");

    clearStageFlags(s);
    expect(viewingRecordId(s) === "tip", "clear restores tip view");

    // Land at past
    setCanvasWorking(s, "past");
    expect(s.workingRecordId === "past" && !workingIsTip(s), "landed past: working != tip");
    expect(!canvasAlreadyShows(s, "tip"), "tip is NOT already shown after landing past (Rhino image 14/17 bug)");
    expect(canvasAlreadyShows(s, "past"), "past is already shown after landing past");
    expect(!landNeeded(s), "no Land needed when viewing the landed moment");

    // Stage tip while working is past, then Land tip
    setStage(s, "tip", "Working", [], 0, true);
    expect(landNeeded(s), "Land needed to make tip Working again");
    setCanvasWorking(s, "tip");
    expect(workingIsTip(s) && s.workingRecordId === null, "landing tip normalizes to null");

    // Edit after landing past appends a new head; canvas becomes that head
    setCanvasWorking(s, "past");
    onRecorded(s, "tip2");
    expect(s.timelineHead === "tip2" && workingIsTip(s), "recorded edit: canvas is new tip");

    // Head moved by another writer while canvas was tip
    onHeadRefreshed(s, "tip3");
    expect(s.workingRecordId === "tip2" && !workingIsTip(s), "head refresh keeps canvas truth at old tip");
    onHeadRefreshed(s, "tip3");
    expect(s.workingRecordId === "tip2", "idempotent refresh");

    return { ok: errors.length === 0, errors: errors };
  }

  var api = {
    RULE: RULE,
    create: create,
    workingRecordIdOrHead: workingRecordIdOrHead,
    workingIs: workingIs,
    workingIsTip: workingIsTip,
    setCanvasWorking: setCanvasWorking,
    onRecorded: onRecorded,
    onHeadRefreshed: onHeadRefreshed,
    setStage: setStage,
    clearStageFlags: clearStageFlags,
    viewingRecordId: viewingRecordId,
    canvasAlreadyShows: canvasAlreadyShows,
    landNeeded: landNeeded,
    selfTest: selfTest,
  };

  root.DoodCanvasTruth = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
