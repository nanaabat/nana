/* global module */
/**
 * Doud collab write lane for Illustrator (and a template for later hosts).
 * Same rules as new/esi/lib/ooo/doud-collab-branch.ts.
 */
(function (root) {
  "use strict";

  function normalizeRole(raw) {
    var role = String(raw || "")
      .trim()
      .toLowerCase();
    if (
      role === "owner" ||
      role === "maintainer" ||
      role === "contributor" ||
      role === "reviewer" ||
      role === "viewer"
    ) {
      return role;
    }
    return "none";
  }

  function shouldWriteMain(role) {
    if (role == null || String(role).trim() === "") return true;
    var n = normalizeRole(role);
    return n === "owner" || n === "maintainer";
  }

  function canWrite(role) {
    if (role == null || String(role).trim() === "") return true;
    var n = normalizeRole(role);
    return n === "owner" || n === "maintainer" || n === "contributor";
  }

  function isReadOnly(role) {
    var n = normalizeRole(role);
    return n === "viewer" || n === "reviewer";
  }

  function isForeignVaultFailure(message) {
    var msg = String(message || "");
    return /vault linked to another account/i.test(msg) || /not a member/i.test(msg);
  }

  function sanitizeHandle(raw) {
    var s = String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/@.*$/, "")
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
    return s || "member";
  }

  function actorHandle(input) {
    input = input || {};
    if (input.actorHandle) return sanitizeHandle(input.actorHandle);
    if (input.email && String(input.email).indexOf("@") >= 0) {
      return sanitizeHandle(String(input.email).split("@")[0]);
    }
    var id = String(input.userId || "").replace(/-/g, "");
    if (id.length >= 8) return "u" + id.slice(0, 8);
    return sanitizeHandle(input.fallback || "member");
  }

  function personalBranchName(handle) {
    return "@" + sanitizeHandle(handle);
  }

  function personalTimelineId(userId, handle) {
    var id = String(userId || "")
      .trim()
      .replace(/-/g, "")
      .toLowerCase();
    if (id.length >= 8) return "tl_collab_" + id;
    return "tl_collab_" + sanitizeHandle(handle);
  }

  function isPersonalTimeline(timelineId) {
    return String(timelineId || "").indexOf("tl_collab_") === 0;
  }

  function resolveWriteLane(input) {
    input = input || {};
    var handle = actorHandle(input);
    if (isReadOnly(input.role) || (String(input.role || "").trim() && normalizeRole(input.role) === "none")) {
      return {
        timelineId: "tl_main",
        branchName: "main",
        branchKind: "main",
        actorLabel: handle,
        readOnly: true,
      };
    }
    if (shouldWriteMain(input.role)) {
      return {
        timelineId: "tl_main",
        branchName: "main",
        branchKind: "main",
        actorLabel: handle,
        readOnly: false,
      };
    }
    var mine = personalTimelineId(input.userId, handle);
    var existing = String(input.existingTimelineId || "").trim();
    var timelineId =
      existing === mine || isPersonalTimeline(existing) ? existing || mine : mine;
    return {
      timelineId: timelineId,
      branchName: personalBranchName(handle),
      branchKind: "branch",
      actorLabel: handle,
      readOnly: false,
    };
  }

  function selfTest() {
    var errors = [];
    function expect(cond, msg) {
      if (!cond) errors.push(msg);
    }
    expect(shouldWriteMain("owner") === true, "owner writes main");
    expect(shouldWriteMain("contributor") === false, "contributor does not write main");
    expect(canWrite("contributor") === true, "contributor can write a branch");
    expect(isReadOnly("viewer") === true, "viewer is read only");
    expect(personalBranchName("Alex") === "@alex", "branch is @handle");
    var lane = resolveWriteLane({
      role: "contributor",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "alex",
    });
    expect(lane.branchName === "@alex", "contributor branch name");
    expect(lane.timelineId.indexOf("tl_collab_") === 0, "stable collab timeline");
    var again = resolveWriteLane({
      role: "contributor",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "alex",
      existingTimelineId: lane.timelineId,
    });
    expect(again.timelineId === lane.timelineId, "second machine reuses the same branch");
    var shared = resolveWriteLane({
      role: "contributor",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "alex",
      existingTimelineId: "tl_collab_aaaaaaaa",
    });
    expect(shared.timelineId === "tl_collab_aaaaaaaa", "person-to-person reconnect reuses sidecar timeline");
    expect(isForeignVaultFailure("Vault linked to another account") === true, "revoked copy");
    var noneLane = resolveWriteLane({
      role: "none",
      userId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      actorHandle: "alex",
    });
    expect(noneLane.readOnly === true, "explicit none is read only");
    expect(noneLane.timelineId === "tl_main", "explicit none stays on main");
    return { ok: errors.length === 0, errors: errors };
  }

  var api = {
    normalizeRole: normalizeRole,
    shouldWriteMain: shouldWriteMain,
    canWrite: canWrite,
    isReadOnly: isReadOnly,
    isForeignVaultFailure: isForeignVaultFailure,
    sanitizeHandle: sanitizeHandle,
    actorHandle: actorHandle,
    personalBranchName: personalBranchName,
    personalTimelineId: personalTimelineId,
    isPersonalTimeline: isPersonalTimeline,
    resolveWriteLane: resolveWriteLane,
    selfTest: selfTest,
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  root.DoudCollabBranch = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
