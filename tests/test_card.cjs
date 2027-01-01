const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const filename = path.join(__dirname, "../custom_components/album_slideshow/www/album-slideshow-card.js");
const source = fs.readFileSync(filename, "utf8");
const context = vm.createContext({ console, setInterval: () => 0, clearInterval: () => {} });
vm.runInContext(source.slice(0, source.indexOf("\ndefineAlbumSlideshowCards();")), context);
const PhotoControls = vm.runInContext("PhotoControls", context);
const Card = vm.runInContext("createAlbumSlideshowCardClass(class {})", context);
const PhotoControlsReveal = vm.runInContext("PhotoControlsReveal", context);

function revealFixture() {
  let clock = 0;
  let nextTimer = 0;
  const timers = new Map();
  context.setTimeout = (callback, delay) => { const id = ++nextTimer; timers.set(id, { at: clock + delay, callback }); return id; };
  context.clearTimeout = id => timers.delete(id);
  const advance = milliseconds => {
    const until = clock + milliseconds;
    while (true) {
      const next = [...timers.entries()].filter(([, timer]) => timer.at <= until).sort((first, second) => first[1].at - second[1].at)[0];
      if (!next) break;
      clock = next[1].at;
      timers.delete(next[0]);
      next[1].callback();
    }
    clock = until;
  };
  const ownerDocument = new EventTarget();
  const card = new EventTarget();
  card.ownerDocument = ownerDocument;
  card.keyboardFocused = false;
  card.matches = () => card.keyboardFocused;
  card.focus = () => { card.keyboardFocused = true; };
  const container = new EventTarget();
  const button = { focus() { container.keyboardFocused = true; } };
  container.shadowRoot = { querySelector: selector => selector === ":focus-visible" ? container.keyboardFocused && button : button };
  const controls = { active: false, close() { this.active = false; } };
  let resumes = 0;
  const reveal = new PhotoControlsReveal(card, container, controls, () => { resumes += 1; });
  const fire = (type, properties = {}, target = card, path = [card]) => {
    const event = new Event(type, { cancelable: true });
    Object.assign(event, { pointerType: "touch", pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0, detail: 1, ...properties });
    event.composedPath = () => path;
    target.dispatchEvent(event);
    return event;
  };
  return { card, container, controls, reveal, ownerDocument, fire, advance, timers, get resumes() { return resumes; } };
}

test("long press reveals controls without triggering a normal click", () => {
  const fixture = revealFixture();
  fixture.fire("pointerdown");
  fixture.advance(499);
  assert.equal(fixture.container.hidden, true);
  fixture.advance(1);
  assert.equal(fixture.container.hidden, false);
  fixture.fire("pointerup");
  assert.equal(fixture.fire("click").defaultPrevented, true);
  fixture.fire("pointerdown");
  fixture.fire("pointerup");
  assert.equal(fixture.fire("click").defaultPrevented, false);
  fixture.reveal.dispose();
});

test("short taps, scrolling, and canceled pointers do not reveal controls", () => {
  for (const cancel of ["pointerup", "pointercancel", "pointerleave", "pointermove"]) {
    const fixture = revealFixture();
    fixture.fire("pointerdown");
    fixture.advance(200);
    fixture.fire(cancel, { clientX: 30 });
    fixture.advance(600);
    assert.equal(fixture.container.hidden, true, cancel);
    assert.equal(fixture.reveal.holding, false, cancel);
    assert.equal(fixture.fire("click").defaultPrevented, false, cancel);
    fixture.reveal.dispose();
  }
});

test("canceling a prolonged hold restarts the dismissal timer", () => {
  const fixture = revealFixture();
  fixture.fire("pointerdown");
  fixture.advance(6000);
  assert.equal(fixture.container.hidden, false);
  fixture.fire("pointercancel");
  fixture.advance(5000);
  assert.equal(fixture.container.hidden, true);
  fixture.reveal.dispose();
});

test("a later right-click is not suppressed by an earlier long press", () => {
  const fixture = revealFixture();
  fixture.fire("pointerdown");
  fixture.advance(500);
  fixture.fire("pointerup");
  fixture.fire("pointerdown", { pointerType: "mouse", button: 2 });
  const menu = fixture.fire("contextmenu", { pointerType: "mouse", button: 2 });
  assert.equal(menu.defaultPrevented, false);
  fixture.reveal.dispose();
});

test("desktop hover reveals controls and inactivity resumes the slideshow", () => {
  const fixture = revealFixture();
  fixture.fire("pointerenter", { pointerType: "mouse" });
  assert.equal(fixture.container.hidden, false);
  fixture.advance(4999);
  assert.equal(fixture.reveal.holding, true);
  fixture.advance(1);
  assert.equal(fixture.container.hidden, true);
  assert.equal(fixture.resumes, 1);
  fixture.reveal.dispose();
});

test("mouse hover-out immediately hides controls and resumes the slideshow", () => {
  const fixture = revealFixture();
  fixture.fire("pointerenter", { pointerType: "mouse" });
  assert.equal(fixture.container.hidden, false);
  fixture.fire("pointerleave", { pointerType: "mouse" });
  assert.equal(fixture.container.hidden, true);
  assert.equal(fixture.reveal.holding, false);
  assert.equal(fixture.resumes, 1);
  assert.equal(fixture.timers.size, 0);
  fixture.fire("pointerenter", { pointerType: "mouse" });
  assert.equal(fixture.container.hidden, false);
  fixture.fire("pointerleave", { pointerType: "mouse" });
  assert.equal(fixture.container.hidden, true);
  assert.equal(fixture.resumes, 2);
  fixture.advance(5000);
  assert.equal(fixture.resumes, 2);
  fixture.reveal.dispose();
});

test("touch pointerleave preserves long-press controls until the idle timeout", () => {
  const fixture = revealFixture();
  fixture.fire("pointerdown");
  fixture.advance(500);
  fixture.fire("pointerup");
  fixture.fire("pointerleave", { pointerType: "touch" });
  assert.equal(fixture.container.hidden, false);
  fixture.advance(4999);
  assert.equal(fixture.container.hidden, false);
  fixture.advance(1);
  assert.equal(fixture.container.hidden, true);
  assert.equal(fixture.resumes, 1);
  fixture.reveal.dispose();
});

test("mouse hover-out keeps controls open for a dialog or active action", () => {
  const fixture = revealFixture();
  fixture.fire("pointerenter", { pointerType: "mouse" });
  fixture.controls.active = true;
  fixture.fire("pointerleave", { pointerType: "mouse" });
  fixture.advance(6000);
  assert.equal(fixture.container.hidden, false);
  assert.equal(fixture.resumes, 0);
  fixture.controls.active = false;
  fixture.reveal.activity();
  fixture.advance(5000);
  assert.equal(fixture.container.hidden, true);
  fixture.reveal.dispose();
});

test("mouse hover-out does not remove keyboard-focused controls", () => {
  for (const focused of ["card", "container"]) {
    const fixture = revealFixture();
    fixture.fire("pointerenter", { pointerType: "mouse" });
    fixture[focused].keyboardFocused = true;
    fixture.fire("pointerleave", { pointerType: "mouse" });
    fixture.advance(6000);
    assert.equal(fixture.container.hidden, false, focused);
    assert.equal(fixture.resumes, 0, focused);
    fixture.reveal.dispose();
  }
});

test("open dialogs and active actions prevent automatic dismissal", () => {
  const fixture = revealFixture();
  fixture.reveal.show();
  fixture.controls.active = true;
  fixture.advance(6000);
  fixture.fire("pointerdown", {}, fixture.ownerDocument, []);
  assert.equal(fixture.container.hidden, false);
  fixture.controls.active = false;
  fixture.reveal.activity();
  fixture.advance(5000);
  assert.equal(fixture.container.hidden, true);
  fixture.reveal.dispose();
});

test("keyboard focus reveals controls and Escape dismisses them", () => {
  const fixture = revealFixture();
  fixture.card.keyboardFocused = true;
  fixture.fire("focusin");
  fixture.advance(6000);
  assert.equal(fixture.container.hidden, false);
  assert.equal(fixture.fire("keydown", { key: "Escape" }).defaultPrevented, true);
  assert.equal(fixture.container.hidden, true);
  fixture.reveal.dispose();
});

test("keyboard activation focuses the toolbar and blur allows dismissal", () => {
  for (const key of ["Enter", " "]) {
    const fixture = revealFixture();
    assert.equal(fixture.fire("keydown", { key }).defaultPrevented, true);
    assert.equal(fixture.container.hidden, false);
    assert.equal(fixture.container.keyboardFocused, true);
    fixture.advance(5000);
    assert.equal(fixture.container.hidden, false);
    fixture.container.keyboardFocused = false;
    fixture.fire("focusout");
    fixture.advance(5000);
    assert.equal(fixture.container.hidden, true);
    fixture.reveal.dispose();
  }
});

test("secondary pointers and right-clicks cannot trigger a long press", () => {
  for (const properties of [{ isPrimary: false }, { button: 2, pointerType: "mouse" }]) {
    const fixture = revealFixture();
    fixture.fire("pointerdown");
    fixture.fire("pointerdown", properties);
    fixture.advance(1000);
    assert.equal(fixture.container.hidden, true);
    fixture.reveal.dispose();
  }
});

test("outside clicks dismiss controls and disposal cancels pending gestures", () => {
  const fixture = revealFixture();
  fixture.reveal.show();
  fixture.fire("pointerdown", {}, fixture.ownerDocument, []);
  assert.equal(fixture.container.hidden, true);
  fixture.fire("pointerdown");
  fixture.reveal.dispose();
  fixture.advance(1000);
  fixture.fire("pointerenter", { pointerType: "mouse" });
  assert.equal(fixture.container.hidden, true);
  assert.equal(fixture.timers.size, 0);
  assert.equal(fixture.reveal.holding, false);
});

test("the photo controls host respects the opt-in visibility toggle", () => {
  assert.match(source, /:host\(\[hidden\]\)\s*\{\s*display:\s*none\s*!important/);
});

test("photo actions send captured IDs and the selected entry", async () => {
  const calls = [];
  const controls = Object.create(PhotoControls.prototype);
  controls._state = { entryId: "new-entry" };
  controls._getHass = () => ({ callWS: async (request) => { calls.push(request); return {}; } });
  await controls._call("hide_photo", { photo_ids: ["displayed-photo"] }, "captured-entry");
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{
    type: "call_service", domain: "album_slideshow", service: "hide_photo",
    service_data: { photo_ids: ["displayed-photo"], entry_id: "captured-entry" },
  }]);
});

test("hidden-photo lists request a service response on demand", async () => {
  let request;
  const controls = Object.create(PhotoControls.prototype);
  controls._state = { entryId: "test" };
  controls._getHass = () => ({ callWS: async (value) => {
    request = value;
    return { response: { total: 0, photos: [] } };
  } });
  const result = await controls._call("list_hidden_photos", { offset: 25, limit: 25 });
  assert.equal(request.return_response, true);
  assert.equal(request.service_data.offset, 25);
  assert.equal(result.total, 0);
});

test("photo actions cannot run without a config entry", async () => {
  const controls = Object.create(PhotoControls.prototype);
  controls._state = {};
  await assert.rejects(controls._call("hide_photo"), /does not support/);
});

test("navigation uses existing slideshow services and the captured entry", async () => {
  for (const service of ["previous_slide", "next_slide"]) {
    const controls = Object.create(PhotoControls.prototype);
    controls._state = { entryId: "selected-entry" };
    const phases = [];
    const requests = [];
    controls._onNavigate = (...args) => phases.push(args);
    controls._runAction = async action => { await action(); return true; };
    controls._getHass = () => ({ callWS: async request => {
      requests.push(request);
      controls._state.entryId = "another-entry";
      return {};
    } });
    assert.equal(await controls._navigate(service), true);
    assert.equal(JSON.stringify(requests), JSON.stringify([{
      type: "call_service", domain: "album_slideshow", service,
      service_data: { entry_id: "selected-entry" },
    }]));
    assert.deepEqual(phases, [["start", "selected-entry"], ["complete", "selected-entry"]]);
  }
});

test("navigation sends the frame on screen so steps start from it", async () => {
  const requests = [];
  const controls = Object.create(PhotoControls.prototype);
  controls._state = { entryId: "test", frameId: 7 };
  controls._runAction = async action => { await action(); return true; };
  controls._getHass = () => ({ callWS: async request => { requests.push(request); return {}; } });
  await controls._navigate("previous_slide");
  assert.equal(JSON.stringify(requests[0].service_data), JSON.stringify({ frame_id: 7, entry_id: "test" }));

  const card = Object.create(Card.prototype);
  let state;
  card._photoControls = { update: value => { state = value; } };
  card._displayedPhotoIds = ["photo"];
  card._displayedFrameId = 7;
  card._refreshPhotoControls({ entry_id: "test", frame_id: 9 });
  assert.equal(state.frameId, 7);
});

test("navigation failure and busy state do not leave a frame override active", async () => {
  const controls = Object.create(PhotoControls.prototype);
  controls._state = { entryId: "test" };
  const phases = [];
  controls._onNavigate = (...args) => phases.push(args);
  controls._run = async () => false;
  assert.equal(await controls._navigate("next_slide"), false);
  assert.deepEqual(phases, [["start", "test"], ["failed", "test"]]);
  controls._busy = true;
  assert.equal(await controls._navigate("next_slide"), false);
  assert.equal(phases.length, 2);
});

test("pause and resume use the existing renamed switch without optimistic state", async () => {
  for (const paused of [false, true]) {
    const controls = Object.create(PhotoControls.prototype);
    controls._state = { entryId: "test-entry", paused };
    const requests = [];
    controls._runAction = async action => { await action(); return true; };
    controls._getHass = () => ({ callWS: async request => {
      requests.push(request);
      if (request.type === "config/entity_registry/list") return [
        { config_entry_id: "different-entry", unique_id: "different-entry_paused", entity_id: "switch.other" },
        { config_entry_id: "test-entry", unique_id: "test-entry_paused", entity_id: "switch.custom_pause_name", disabled_by: null },
      ];
      return {};
    } });
    assert.equal(await controls._togglePause(), true);
    assert.equal(JSON.stringify(requests[1]), JSON.stringify({
      type: "call_service", domain: "switch", service: paused ? "turn_off" : "turn_on",
      service_data: { entity_id: "switch.custom_pause_name" },
    }));
    assert.equal(controls._state.paused, paused);
  }
});

test("missing or disabled pause switch cannot target a different entry", async () => {
  for (const disabled of [true, false]) {
    const controls = Object.create(PhotoControls.prototype);
    controls._state = { entryId: "test-entry", paused: false };
    controls._runAction = action => action();
    let serviceCalls = 0;
    controls._getHass = () => ({ callWS: async request => {
      if (request.type === "config/entity_registry/list") return disabled ? [{
        config_entry_id: "test-entry", unique_id: "test-entry_paused",
        entity_id: "switch.disabled", disabled_by: "user",
      }] : [];
      serviceCalls += 1;
    } });
    await assert.rejects(controls._togglePause(), /pause switch is unavailable/);
    assert.equal(serviceCalls, 0);
  }
});

test("toolbar availability and pause icon follow reported HA state", () => {
  const controls = Object.create(PhotoControls.prototype);
  const elements = new Map();
  for (const id of ["previous", "next", "pause", "hide", "undo", "manage"]) {
    const icon = { setAttribute(name, value) { this[name] = value; } };
    elements.set(id, {
      setAttribute(name, value) { this[name] = value; },
      querySelector() { return icon; },
    });
  }
  controls._root = { getElementById: id => elements.get(id) };
  controls._state = {};
  const state = { entryId: "test", photoIds: ["photo"], paused: false, canPrevious: false, canNext: true };
  controls.update(state);
  assert.equal(elements.get("previous").disabled, true);
  assert.equal(elements.get("next").disabled, false);
  assert.equal(elements.get("pause").title, "Pause slideshow");
  assert.equal(elements.get("pause").querySelector().icon, "mdi:pause");
  controls.update({ ...state, paused: true, canPrevious: true });
  assert.equal(elements.get("previous").disabled, false);
  assert.equal(elements.get("pause")["aria-label"], "Resume slideshow");
  assert.equal(elements.get("pause").querySelector().icon, "mdi:play");
  controls._busy = true;
  controls.update(state);
  assert.ok([...elements.values()].every(element => element.disabled));
  controls._busy = false;
  controls.update({ entryId: "test", paused: true, canNext: false, canPrevious: false });
  assert.equal(elements.get("next").disabled, true);
  assert.equal(elements.get("pause").disabled, false);
  assert.equal(elements.get("manage").disabled, false);
});

test("the editor keeps Refresh but avoids duplicate navigation buttons", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  const wrap = { querySelectorAll: () => [] };
  editor.shadowRoot = { querySelector: () => wrap };
  editor._config = { entity: "camera.test" };
  editor._siblings = { previous_button: "button.previous", next_button: "button.next", refresh_button: "button.refresh" };
  editor._hass = { states: { "camera.test": { attributes: { entry_id: "test" } } } };
  editor._renderActions();
  assert.ok(wrap.innerHTML.includes("Refresh album"));
  assert.ok(!wrap.innerHTML.includes("Previous slide"));
  assert.ok(!wrap.innerHTML.includes("Next slide"));
  delete editor._hass.states["camera.test"].attributes.entry_id;
  editor._renderActions();
  assert.ok(wrap.innerHTML.includes("Previous slide"));
  assert.ok(wrap.innerHTML.includes("Next slide"));
});

function navigationCardFixture() {
  const clock = revealFixture();
  const requests = [];
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", fit: "contain" };
  card._controlsReveal = { holding: true };
  card._displayedPhotoIds = ["old-photo"];
  card._displayedFrameId = 1;
  card._lastFrameId = 1;
  card._lastEntityPicture = "/photo.jpg?frame=1";
  card._loadGeneration = 0;
  card._hiddenRevision = 0;
  const attrs = { entry_id: "test", frame_id: 1, hidden_revision: 0, displayed_photo_ids: ["old-photo"], entity_picture: "/photo.jpg?frame=1" };
  card._hass = { states: { "camera.test": { attributes: attrs } } };
  card._performSwap = () => {};
  const advance = frameId => {
    Object.assign(attrs, { frame_id: frameId, entity_picture: `/photo.jpg?frame=${frameId}`, displayed_photo_ids: [`photo-${frameId}`] });
    card._maybeSwap();
  };
  return { card, attrs, requests, advance, clock };
}

test("explicit navigation bypasses the toolbar hold then holds the new frame", () => {
  for (const responseFirst of [false, true]) {
    const { card, requests, advance, clock } = navigationCardFixture();
    card._holdSwapsUntil = Infinity;
    card._controlNavigation("start", "test");
    assert.equal(card._holdSwapsUntil, 0);
    if (responseFirst) card._controlNavigation("complete", "test");
    advance(2);
    assert.equal(requests.length, 1);
    requests[0].onload();
    assert.equal(card._displayedFrameId, 2);
    if (!responseFirst) card._controlNavigation("complete", "test");
    assert.equal(card._navigationRequest, null);
    advance(3);
    assert.equal(requests.length, 1);
    assert.equal(card._displayedFrameId, 2);
    assert.equal(card._controlsReveal.holding, true);
    clock.advance(5000);
    assert.equal(card._navigationRequest, null);
  }
});

test("failed or unchanged navigation restores the normal frame hold", () => {
  for (const phase of ["failed", "complete"]) {
    const { card, requests, advance, clock } = navigationCardFixture();
    card._controlNavigation("start", "test");
    card._controlNavigation(phase, "test");
    clock.advance(5000);
    assert.equal(card._navigationRequest, null);
    advance(2);
    assert.equal(requests.length, 0);
  }
});

test("navigation override ignores a different entry and is cleared on disconnect", () => {
  const { card, clock } = navigationCardFixture();
  card._controlNavigation("start", "other-entry");
  assert.equal(card._navigationRequest, undefined);
  card._controlNavigation("start", "test");
  card._controlNavigation("complete", "test");
  card._controlsReveal.dispose = () => {};
  card.disconnectedCallback();
  clock.advance(5000);
  assert.equal(card._navigationRequest, null);
  assert.equal(card._navigationTimer, null);
});

test("paired hide choices retain IDs when the slideshow advances", () => {
  const controls = Object.create(PhotoControls.prototype);
  controls._state = { entryId: "test", photoIds: ["left", "right"], orientation: "horizontal" };
  const buttons = [];
  const calls = [];
  controls._open = () => ({ appendChild(button) { buttons.push(button); } });
  controls._button = (label, icon, action) => ({ label, action });
  controls._run = (...args) => calls.push(args);
  controls._hide();
  controls._state = { entryId: "other", photoIds: ["new-photo"] };
  buttons[1].action();
  assert.equal(buttons[1].label, "Hide right photo");
  assert.equal(JSON.stringify(calls), JSON.stringify([["hide_photo", { photo_ids: ["right"] }, "test"]]));
});

test("exclusion updates override tap-pause and empty the display", () => {
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test" };
  card._hiddenRevision = 0;
  card._holdSwapsUntil = Infinity;
  card._hass = { states: { "camera.test": { attributes: { hidden_revision: 1, displayed_photo_ids: [], empty_reason: "all_hidden" } } } };
  let clears = 0;
  let placeholder;
  card._clearDisplayedPhotos = () => { clears += 1; card._holdSwapsUntil = 0; };
  card._setPlaceholder = (value) => { placeholder = value; };
  card._maybeSwap();
  assert.ok(clears > 0);
  assert.equal(card._holdSwapsUntil, 0);
  assert.equal(placeholder, "All photos hidden");
});

test("a replacement frame clears the preparing placeholder after hiding", () => {
  const requests = [];
  const elements = new Map();
  const makeElement = () => ({
    src: "",
    classList: { add() {}, remove() {} },
    removeAttribute(name) { if (name === "src") this.src = ""; },
    replaceChildren() {},
    appendChild(element) { elements.set(element.id, element); },
    remove() { elements.delete(this.id); },
  });
  for (const id of ["a", "b", "blur-a", "blur-b", "captions", "stage"]) {
    elements.set(id, makeElement());
  }
  context.document = { createElement: makeElement };
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", fit: "contain", transition: "none" };
  card.shadowRoot = { getElementById: id => elements.get(id) };
  card._hiddenRevision = 0;
  card._loadGeneration = 0;
  card._lastFrameId = 1;
  card._lastEntityPicture = "/camera.jpg?frame=1";
  card._displayedPhotoIds = ["hidden-photo"];
  card._showing = "a";
  card._holdSwapsUntil = Infinity;
  elements.get("a").src = card._lastEntityPicture;
  const attributes = {
    frame_id: 1,
    hidden_revision: 1,
    displayed_photo_ids: [],
    entity_picture: "/camera.jpg?frame=1",
  };
  card._hass = { states: { "camera.test": { attributes } } };
  card._maybeSwap();
  assert.equal(elements.get("placeholder").textContent, "Preparing next photo...");
  assert.equal(elements.get("a").src, "");
  attributes.frame_id = 2;
  attributes.entity_picture = "/camera.jpg?frame=2";
  card._maybeSwap();
  assert.equal(requests.length, 0);
  attributes.frame_id = 3;
  attributes.displayed_photo_ids = ["replacement-photo"];
  attributes.entity_picture = "/camera.jpg?frame=3";
  card._maybeSwap();
  assert.equal(requests.length, 1);
  requests[0].onload();
  assert.equal(elements.has("placeholder"), false);
  assert.equal(elements.get("a").src, "/camera.jpg?frame=3");
  assert.equal(JSON.stringify(card._displayedPhotoIds), '["replacement-photo"]');
});

test("the photo on screen stays while the slideshow reloads", () => {
  const requests = [];
  const elements = new Map();
  const makeElement = () => ({
    src: "",
    classList: { add() {}, remove() {} },
    removeAttribute(name) { if (name === "src") this.src = ""; },
    replaceChildren() {},
    appendChild(element) { elements.set(element.id, element); },
    remove() { elements.delete(this.id); },
  });
  for (const id of ["a", "b", "blur-a", "blur-b", "captions", "stage"]) {
    elements.set(id, makeElement());
  }
  context.document = { createElement: makeElement };
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", fit: "contain", transition: "none" };
  card.shadowRoot = { getElementById: id => elements.get(id) };
  card._hiddenRevision = 0;
  card._loadGeneration = 0;
  card._lastFrameId = 40;
  card._lastEntityPicture = "/camera.jpg?frame=40";
  card._displayedPhotoIds = ["on-screen"];
  card._showing = "a";
  card._holdSwapsUntil = 0;
  elements.get("a").src = card._lastEntityPicture;
  const state = { attributes: {} };
  card._hass = { states: { "camera.test": state } };
  // Unavailable while the integration reloads, then a moment with no frame yet.
  card._maybeSwap();
  state.attributes = { frame_id: 0, hidden_revision: 0, displayed_photo_ids: [], entity_picture: "/camera.jpg?frame=0" };
  card._maybeSwap();
  assert.equal(elements.has("placeholder"), false);
  assert.equal(elements.get("a").src, "/camera.jpg?frame=40");
  assert.equal(requests.length, 0);
  state.attributes = { frame_id: 1, hidden_revision: 0, displayed_photo_ids: ["next"], entity_picture: "/camera.jpg?frame=1" };
  card._maybeSwap();
  assert.equal(requests.length, 1);
  requests[0].onload();
  assert.equal(elements.get(card._showing).src, "/camera.jpg?frame=1");
  assert.equal(JSON.stringify(card._displayedPhotoIds), '["next"]');
});

test("old image requests cannot reveal a frame after exclusion invalidation", () => {
  const requests = [];
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test" };
  card._loadGeneration = 0;
  card._hass = { states: { "camera.test": { attributes: { frame_id: 2, hidden_revision: 0 } } } };
  let swaps = 0;
  card._performSwap = () => { swaps += 1; };
  card._loadAndSwap("/old.jpg", "contain", false, null, { entityId: "camera.test", frameId: 2, hiddenRevision: 0, photoIds: ["old"] });
  card._loadGeneration += 1;
  requests[0].onload();
  assert.equal(swaps, 0);
});

test("visible controls hold the current frame until dismissed", () => {
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", fit: "contain" };
  card._controlsReveal = { holding: true };
  card._displayedPhotoIds = ["current"];
  card._lastFrameId = 1;
  card._hiddenRevision = 0;
  card._hass = { states: { "camera.test": { attributes: { frame_id: 2, hidden_revision: 0, displayed_photo_ids: ["next"], entity_picture: "/next.jpg" } } } };
  let loads = 0;
  card._loadAndSwap = () => { loads += 1; };
  card._maybeSwap();
  assert.equal(loads, 0);
  assert.equal(card._lastFrameId, 1);
  card._controlsReveal.holding = false;
  card._maybeSwap();
  assert.equal(loads, 1);
  assert.equal(card._lastFrameId, 2);
});

test("a pending image cannot change the photo under open controls", () => {
  const requests = [];
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test" };
  card._loadGeneration = 0;
  card._controlsReveal = { holding: true };
  card._displayedPhotoIds = ["current"];
  card._lastFrameId = 2;
  card._hass = { states: { "camera.test": { attributes: { frame_id: 2 } } } };
  card._performSwap = () => assert.fail("a held photo changed");
  card._loadAndSwap("/next.jpg", "contain", false, null, { entityId: "camera.test", frameId: 2, photoIds: ["next"] });
  requests[0].onload();
  assert.equal(card._lastFrameId, null);
  assert.equal(JSON.stringify(card._displayedPhotoIds), '["current"]');
});

test("exclusions clear a held photo and allow a safe replacement", () => {
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", fit: "contain" };
  card._controlsReveal = { holding: true };
  card._displayedPhotoIds = ["hidden"];
  card._hiddenRevision = 0;
  card._hass = { states: { "camera.test": { attributes: { frame_id: 3, hidden_revision: 1, displayed_photo_ids: ["safe"], entity_picture: "/safe.jpg" } } } };
  let cleared = false;
  let loaded;
  card._clearDisplayedPhotos = () => { cleared = true; card._displayedPhotoIds = []; };
  card._loadAndSwap = (url) => { loaded = url; };
  card._maybeSwap();
  assert.equal(cleared, true);
  assert.equal(loaded, "/safe.jpg?_frame=3");
});

test("a frame change during image loading retries rather than using mismatched IDs", () => {
  const requests = [];
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test" };
  card._loadGeneration = 0;
  card._hass = { states: { "camera.test": { attributes: { frame_id: 3, hidden_revision: 0 } } } };
  let retries = 0;
  card._maybeSwap = () => { retries += 1; };
  card._performSwap = () => assert.fail("stale image was shown");
  card._loadAndSwap("/old.jpg", "contain", false, null, { entityId: "camera.test", frameId: 2, hiddenRevision: 0, photoIds: ["old"] });
  requests[0].onload();
  assert.equal(retries, 1);
});

test("older cameras without frame IDs still display images", () => {
  const requests = [];
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test" };
  card._loadGeneration = 0;
  card._hass = { states: { "camera.test": { attributes: {} } } };
  let swaps = 0;
  card._performSwap = () => { swaps += 1; };
  card._loadAndSwap("/legacy.jpg", "contain", false, null, { entityId: "camera.test", frameId: null, photoIds: [] });
  requests[0].onload();
  assert.equal(swaps, 1);
});

test("the visual editor round-trips the optional photo controls setting", () => {
  context.CustomEvent = class {
    constructor(type, options) { this.type = type; this.detail = options.detail; }
  };
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", photo_controls: true });
  const interaction = editor._schema().find(section => section.title === "Interaction");
  assert.ok(interaction.schema.find(field => field.name === "photo_controls"));
  assert.equal(editor._data().photo_controls, "always");
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._valueChanged({ stopPropagation() {}, detail: { value: editor._data() } });
  assert.equal(saved.photo_controls, true);
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._data(), photo_controls: false } } });
  assert.equal(saved.photo_controls, undefined);
});

test("photo control modes preserve legacy boolean settings", () => {
  const settings = [
    [undefined, "off"], [false, "off"], [true, "always"],
    ["off", "off"], ["always", "always"], ["on_demand", "on_demand"],
  ];
  for (const [value, expected] of settings) {
    const card = Object.create(Card.prototype);
    card.setConfig({ entity: "camera.test", photo_controls: value });
    assert.equal(card._config.photo_controls, expected);
  }
  const card = Object.create(Card.prototype);
  assert.throws(() => card.setConfig({ entity: "camera.test", photo_controls: "invalid" }), /unknown photo controls mode/);
});

test("the editor offers and serializes on-demand controls", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", photo_controls: "on_demand" });
  const interaction = editor._schema().find(section => section.title === "Interaction");
  const field = interaction.schema.find(field => field.name === "photo_controls");
  assert.equal(JSON.stringify(field.selector.select.options.map(option => option.value)), '["off","on_demand","always"]');
  assert.equal(editor._data().photo_controls, "on_demand");
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._valueChanged({ stopPropagation() {}, detail: { value: editor._data() } });
  assert.equal(saved.photo_controls, "on_demand");
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._data(), photo_controls: "off" } } });
  assert.equal(saved.photo_controls, undefined);
});

test("camera and exposure caption fields normalize without changing defaults", () => {
  const card = Object.create(Card.prototype);
  assert.equal(JSON.stringify(card._normalizeCaption(true).show), '["date","location"]');
  const normalized = card._normalizeCaption({ show: "date,camera,ISO,exposure_time_seconds,unknown,camera" });
  assert.equal(JSON.stringify(normalized.show), '["date","camera","iso","exposure_time_seconds"]');
});

test("captions format camera details and standard exposure values", () => {
  const card = Object.create(Card.prototype);
  card._hass = { locale: { language: "en" } };
  const frame = {
    description: "A photo", camera_make: "Google", camera_model: "Pixel 11 Pro Fold",
    focal_length_mm: 5.28, aperture_f_number: 1.7, iso: 116, exposure_time_seconds: 0.008,
  };
  const caption = { show: ["description", "camera", "focal_length_mm", "aperture_f_number", "iso", "exposure_time_seconds"] };
  assert.equal(JSON.stringify(card._captionLines(frame, caption)),
    '["A photo","Google Pixel 11 Pro Fold","5.28 mm","f/1.7","ISO 116","1/125 s"]');
  assert.equal(JSON.stringify(card._captionLines({ camera_make: "Canon", camera_model: "Canon EOS R5" }, { show: ["camera"] })), '["Canon EOS R5"]');
  assert.equal(JSON.stringify(card._captionLines({ exposure_time_seconds: 2.5 }, { show: ["exposure_time_seconds"] })), '["2.5 s"]');
});

test("captions omit unavailable and invalid camera fields", () => {
  const card = Object.create(Card.prototype);
  const caption = { show: ["camera", "camera_model", "iso", "focal_length_mm", "aperture_f_number", "exposure_time_seconds"] };
  for (const value of [null, undefined, NaN, Infinity, -1, 0, true, "100"]) {
    assert.equal(JSON.stringify(card._captionLines({ camera_model: " ", iso: value, focal_length_mm: value, aperture_f_number: value, exposure_time_seconds: value }, caption)), '[]');
  }
});

test("paired captions use each photo's metadata instead of primary values", () => {
  const card = Object.create(Card.prototype);
  const data = { camera_model: "Wrong fallback", iso: 999, caption_frames: [
    { camera_model: "First camera", iso: 20 }, { camera_model: "Second camera", iso: 200 },
  ] };
  const frames = card._buildCaptionFrames(data);
  const config = { show: ["camera_model", "iso"] };
  assert.equal(JSON.stringify(card._captionLines(frames[0], config)), '["First camera","ISO 20"]');
  assert.equal(JSON.stringify(card._captionLines(frames[1], config)), '["Second camera","ISO 200"]');
  const legacy = card._buildCaptionFrames({ camera_make: "Apple", camera_model: "iPhone", iso: 100 });
  assert.equal(JSON.stringify(card._captionLines(legacy[0], { show: ["camera", "iso"] })), '["Apple iPhone","ISO 100"]');
});

test("caption snapshot includes exposure metadata for legacy flat cameras", () => {
  const fixture = navigationCardFixture();
  const { card, attrs } = fixture;
  card._config.caption = card._normalizeCaption({ show: ["camera", "iso"] });
  card._controlsReveal.holding = false;
  card._holdSwapsUntil = 0;
  card._lastFrameId = null;
  Object.assign(attrs, { camera_make: "Apple", camera_model: "iPhone", iso: 20 });
  let captured;
  card._loadAndSwap = (_url, _fit, _blur, data) => { captured = data; };
  card._maybeSwap();
  assert.equal(captured.camera_model, "iPhone");
  assert.equal(captured.iso, 20);
});

test("editor round-trips new caption fields and offers metadata choices", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  const show = ["date", "camera", "iso", "aperture_f_number", "exposure_time_seconds"];
  editor.setConfig({ entity: "camera.test", caption: { show } });
  const schema = editor._captionSchema();
  const choices = schema.find(field => field.name === "caption_show").selector.select.options;
  assert.ok(show.every(field => choices.some(option => option.value === field)));
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._valueChanged({ stopPropagation() {}, detail: { value: editor._data() } });
  assert.equal(JSON.stringify(saved.caption.show), JSON.stringify(show));
});

test("lookback and age bias controls only show for the applicable modes", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor._siblings = {
    date_filter: "select.dates", order_mode: "select.order",
    custom_lookback_days: "number.days", shuffle_age_bias: "number.bias",
  };
  editor._hass = { states: {
    "select.dates": { state: "custom_days", attributes: { options: ["off", "custom_days"] } },
    "select.order": { state: "random", attributes: { options: ["random", "newest_taken"] } },
    "number.days": { state: "1825", attributes: { min: 1, max: 36500, step: 1 } },
    "number.bias": { state: "-50", attributes: { min: -100, max: 100, step: 1 } },
  } };
  const fields = editor._liveSchema();
  assert.equal(fields.find(field => field.name === "live_shuffle_age_bias").selector.number.mode, "slider");
  assert.ok(fields.some(field => field.name === "live_custom_lookback_days"));
  assert.equal(editor._liveDataFromStates().live_custom_lookback_days, 1825);
  assert.equal(editor._liveDataFromStates().live_shuffle_age_bias, -50);
  editor._hass.states["select.dates"].state = "off";
  editor._hass.states["select.order"].state = "newest_taken";
  assert.ok(!editor._liveSchema().some(field => ["live_custom_lookback_days", "live_shuffle_age_bias"].includes(field.name)));
});

test("playlist controls call number services without writing them into card config", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor._siblings = { custom_lookback_days: "number.renamed_days", shuffle_age_bias: "number.renamed_bias" };
  editor._liveData = { live_custom_lookback_days: 365, live_shuffle_age_bias: 0 };
  const calls = [];
  editor._hass = { callService: (...args) => calls.push(args) };
  editor.dispatchEvent = () => { throw new Error("Live setting leaked into card YAML"); };
  editor._valueChanged({ stopPropagation() {}, detail: { value: { live_custom_lookback_days: 1825 } } });
  editor._valueChanged({ stopPropagation() {}, detail: { value: { live_shuffle_age_bias: 60 } } });
  assert.equal(JSON.stringify(calls), JSON.stringify([
    ["number", "set_value", { entity_id: "number.renamed_days", value: 1825 }],
    ["number", "set_value", { entity_id: "number.renamed_bias", value: 60 }],
  ]));
});

test("caption fitting shrinks overflowing text and restores the chosen size when space returns", () => {
  const card = Object.create(Card.prototype);
  card._config = { caption: { font_size: "20px" } };
  let availableHeight = 100;
  const box = {
    style: {}, _captionFontSize: "20px",
  };
  const stack = {
    clientWidth: 120, scrollWidth: 120,
    querySelectorAll: () => [box],
    get clientHeight() { return Math.min(availableHeight, this.scrollHeight); },
    get scrollHeight() { return Math.ceil(Number.parseFloat(box.style.fontSize) * 12); },
  };
  context.getComputedStyle = element => ({ fontSize: element.style.fontSize });
  card.shadowRoot = { querySelectorAll: () => [stack] };
  card._fitCaptions();
  assert.ok(Number.parseFloat(box.style.fontSize) < 20);
  assert.ok(stack.scrollHeight <= availableHeight);
  availableHeight = 300;
  card._fitCaptions();
  assert.equal(box.style.fontSize, "20px");
});

test("caption fitting leaves hidden regions ready for a later resize", () => {
  const card = Object.create(Card.prototype);
  card._config = { caption: { font_size: "14px" } };
  const box = { style: {}, _captionFontSize: "14px" };
  const stack = { clientWidth: 0, clientHeight: 0, querySelectorAll: () => [box] };
  card.shadowRoot = { querySelectorAll: () => [stack] };
  card._fitCaptions();
  assert.equal(box.style.fontSize, "14px");
});

// A small DOM for caption and swap tests: elements keep children, classes,
// styles and listeners, and record any HTML they are given.
class FakeText {
  constructor(data) { this.data = String(data); this.parentNode = null; }
  get textContent() { return this.data; }
}

class FakeElement {
  constructor(tag = "div") {
    this.localName = tag;
    this.childNodes = [];
    this.parentNode = null;
    this.style = {};
    this.listeners = {};
    const classes = new Set();
    this._classes = classes;
    this.classList = {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      toggle: (name, on = !classes.has(name)) => (on ? classes.add(name) : classes.delete(name)),
      contains: name => classes.has(name),
    };
  }
  get className() { return [...this._classes].join(" "); }
  set className(value) {
    this._classes.clear();
    String(value).split(/\s+/).filter(Boolean).forEach(name => this._classes.add(name));
  }
  get children() { return this.childNodes.filter(node => node instanceof FakeElement); }
  get textContent() { return this.childNodes.map(node => node.textContent).join(""); }
  set textContent(value) { this.replaceChildren(...(String(value) ? [new FakeText(value)] : [])); }
  set innerHTML(value) { this.html = value; }
  get innerHTML() { return this.html ?? ""; }
  get offsetWidth() { return 0; }
  appendChild(node) {
    node.parentNode?.removeChild(node);
    node.parentNode = this;
    this.childNodes.push(node);
    return node;
  }
  removeChild(node) {
    this.childNodes = this.childNodes.filter(child => child !== node);
    node.parentNode = null;
  }
  append(...nodes) { for (const node of nodes) this.appendChild(typeof node === "string" ? new FakeText(node) : node); }
  replaceChildren(...nodes) {
    for (const node of [...this.childNodes]) this.removeChild(node);
    this.append(...nodes);
  }
  remove() { this.parentNode?.removeChild(this); }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  removeEventListener(type, listener) { this.listeners[type] = (this.listeners[type] || []).filter(item => item !== listener); }
  dispatch(type, properties = {}) {
    for (const listener of [...(this.listeners[type] || [])]) listener({ type, target: this, ...properties });
  }
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
}

function withFakeDocument(run) {
  const previous = context.document;
  context.document = { createElement: tag => new FakeElement(tag), createTextNode: data => new FakeText(data) };
  try {
    return run();
  } finally {
    context.document = previous;
  }
}

/** A card whose captions render into a fake ``#captions`` container. */
function captionCard(config, hass = { locale: { language: "en" } }) {
  const card = Object.create(Card.prototype);
  card.setConfig({ entity: "camera.test", ...config });
  card._hass = hass;
  const container = new FakeElement();
  card.shadowRoot = { getElementById: id => (id === "captions" ? container : null), querySelectorAll: () => [] };
  return { card, container };
}

const captionBoxes = layer => layer.children.flatMap(region => region._captionStack.children);

function useFakeTimers() {
  const previous = { setTimeout: context.setTimeout, clearTimeout: context.clearTimeout };
  const timers = new Map();
  let nextId = 0;
  context.setTimeout = (callback, delay) => { timers.set(++nextId, { callback, delay }); return nextId; };
  context.clearTimeout = id => timers.delete(id);
  return {
    timers,
    runAll() {
      for (const [id, timer] of [...timers]) {
        timers.delete(id);
        timer.callback();
      }
    },
    restore() { Object.assign(context, previous); },
  };
}

test("camera and description captions remain literal text", () => withFakeDocument(() => {
  const description = '<img src="invalid" onerror="alert(1)">';
  const model = "<script>not markup</script>";
  const { card, container } = captionCard({ caption: { show: ["description", "camera_model"] } });
  card._renderCaptions({ caption_frames: [{ description, camera_model: model }] }, false);
  const [live, photo] = container.children;
  const lines = captionBoxes(photo)[0].children;
  assert.equal(lines[0].textContent, description);
  assert.equal(lines[1].textContent, model);
  assert.equal(lines[0].children.length, 0);
  assert.ok([live, photo].flatMap(layer => layer.descendants()).every(element => element.html === undefined));
}));

test("multiple captions keep independent content and styles while legacy config still works", () => {
  const card = Object.create(Card.prototype);
  card.setConfig({ entity: "camera.test", caption: { show: ["date"], font_size: "18px" } });
  assert.equal(card._config.captions.length, 1);
  assert.equal(card._config.caption.font_size, "18px");
  card.setConfig({ entity: "camera.test", captions: [
    { show: ["date"], position: "bottom-left", font_size: "16px" },
    { show: ["current_date", "current_time"], position: "top-right", font_size: "24px", per_image: false },
    { show: ["description"], enabled: false },
  ] });
  assert.equal(card._config.captions.length, 2);
  assert.equal(card._config.captions[0].font_size, "16px");
  assert.equal(card._config.captions[1].font_size, "24px");
  assert.equal(card._config.captions[1].position, "top-right");
  assert.equal(card._config.captions[1].per_image, false);
  card.setConfig({ entity: "camera.test", caption: true, captions: [] });
  assert.equal(card._config.caption, null);
  assert.equal(card._config.captions.length, 0);
  assert.throws(() => card.setConfig({ entity: "camera.test", captions: {} }), /must be a list/);
});

test("multiple overlays retain paired metadata and allow a whole-frame clock", () => withFakeDocument(() => {
  const { card } = captionCard({ captions: [
    { show: ["camera"], per_image: true },
    { show: ["current_time"], position: "top-right" },
  ] });
  const data = { pair_orientation: "horizontal", caption_frames: [{ camera_model: "First" }, { camera_model: "Second" }] };
  const added = card._captionPlan(data).flatMap(region => region.boxes.map(box => ({ region, box })));
  assert.equal(added.length, 3);
  assert.equal(added[0].box.rows[0].parts[0].content, "First");
  assert.equal(added[1].box.rows[0].parts[0].content, "Second");
  assert.equal(added[1].region.half, 1);
  assert.equal(added[2].region.orientation, null);
  card._renderCaptions(data, false);
  assert.equal(card._captionData, data);
}));

test("today and the clock use HA timezone and stay distinct from the photo date", () => {
  const card = Object.create(Card.prototype);
  card._hass = { locale: { language: "en-US", time_format: "24" }, config: { time_zone: "America/Los_Angeles" } };
  const caption = card._normalizeCaption({ show: ["date", "current_date", "current_time"], date_format: "YYYY-MM-DD", time_seconds: true });
  const now = new Date("2026-09-30T06:59:58Z");
  const lines = card._captionLines({ captured_at: "1995-06-01T12:00:00Z" }, caption, now);
  assert.equal(lines[0], "1995-06-01");
  assert.equal(lines[1], "2026-09-29");
  assert.equal(lines[2], "23:59:58");
  assert.equal(card._captionLines({}, { ...caption, show: ["current_date"] }, new Date("2026-09-30T07:00:00Z"))[0], "2026-09-30");
  assert.match(card._formatCurrentTime(now, { time_format: "12h" }), /11:59\s*PM/);
  assert.equal(card._formatCurrentTime(new Date("2026-09-30T07:00:00Z"), { time_format: "24h" }), "00:00");
});

test("clock refresh is independent of paused photos and stops when removed", () => {
  const previousSetTimeout = context.setTimeout;
  const previousClearTimeout = context.clearTimeout;
  const timers = new Map();
  let nextId = 0;
  context.setTimeout = (callback, delay) => { timers.set(++nextId, { callback, delay }); return nextId; };
  context.clearTimeout = identifier => timers.delete(identifier);
  try {
    const card = Object.create(Card.prototype);
    card.setConfig({ entity: "camera.test", captions: [{ show: ["current_time"], time_seconds: true }] });
    card.isConnected = true;
    card._captionData = { paused: true, caption_frames: [{ camera_model: "Shown photo" }] };
    let refreshed;
    card._renderCaptions = (data, fade) => { refreshed = { data, fade }; };
    card._maybeSwap = () => { throw new Error("Clock must not change the photo"); };
    card._scheduleCaptionClock();
    assert.equal(timers.size, 1);
    const timer = [...timers.values()][0];
    assert.ok(timer.delay > 0 && timer.delay <= 1020);
    timer.callback();
    assert.equal(refreshed.data, card._captionData);
    assert.equal(refreshed.fade, false);
    card._scheduleCaptionClock();
    const activeId = card._captionClockTimer;
    card.disconnectedCallback();
    assert.ok(!timers.has(activeId));
    assert.equal(card._captionClockTimer, null);
  } finally {
    context.setTimeout = previousSetTimeout;
    context.clearTimeout = previousClearTimeout;
  }
});

test("caption editor adds, duplicates, changes, and removes independent overlays", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", caption: { show: ["date"], font_size: "18px", color: "gold" } });
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._addCaption(0);
  assert.equal(saved.caption, undefined);
  assert.equal(saved.captions.length, 2);
  assert.equal(saved.captions[0].font_size, "18px");
  assert.equal(saved.captions[1].font_size, "18px");
  assert.equal(saved.captions[1].color, "gold");
  assert.equal(saved.captions[1].position, "top-left");
  assert.notEqual(saved.captions[0].show, saved.captions[1].show);
  editor._captionChanged(1, { stopPropagation() {}, detail: { value: {
    caption_show: ["current_date", "current_time"], caption_position: "top-right",
    caption_font_size: "28px", caption_time_format: "24h", caption_time_seconds: true,
    caption_per_image: false,
  } } });
  assert.equal(JSON.stringify(saved.captions[0].show), '["date"]');
  assert.equal(JSON.stringify(saved.captions[1].show), '["current_date","current_time"]');
  assert.equal(saved.captions[1].font_size, "28px");
  assert.equal(saved.captions[1].time_format, "24h");
  assert.equal(saved.captions[1].time_seconds, true);
  assert.equal(saved.captions[1].per_image, false);
  editor._removeCaption(0);
  assert.equal(saved.captions.length, 1);
  assert.equal(saved.captions[0].position, "top-right");
  editor._removeCaption(0);
  assert.equal(saved.captions, undefined);
  assert.equal(saved.caption, undefined);
});

test("caption editor keeps multiple settings during unrelated card edits and YAML reloads", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  const captions = [
    { show: ["location"], position: "bottom-left", font_size: "1.2em" },
    { show: ["current_time"], position: "top-right", time_seconds: true, enabled: false },
  ];
  editor.setConfig({ entity: "camera.test", captions });
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._data(), transition: "fade" } } });
  assert.equal(JSON.stringify(saved.captions), JSON.stringify(captions));
  assert.equal(saved.transition, "fade");
  editor.setConfig(JSON.parse(JSON.stringify(saved)));
  assert.equal(editor._captionData(editor._editorCaptions()[1]).caption_enabled, false);
  assert.equal(editor._captionData(editor._editorCaptions()[0]).caption_font_size, "1.2em");
});

test("caption editor offers clock controls only when selected and retains empty or disabled rows", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test" });
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._addCaption();
  assert.ok(saved.caption);
  assert.ok(!editor._captionSchema().some(field => field.name === "caption_time_format"));
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: {
    caption_show: ["current_time"], caption_enabled: false,
  } } });
  assert.equal(saved.caption.enabled, false);
  assert.ok(editor._captionSchema().some(field => field.name === "caption_time_format"));
  assert.ok(!editor._captionSchema().some(field => field.name === "caption_date_format"));
  assert.ok(!editor._captionSchema().some(field => field.name === "caption_per_image"));
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_show: [] } } });
  assert.equal(editor._editorCaptions().length, 1);
  assert.equal(JSON.stringify(saved.caption.show), '[]');
  const choices = editor._captionSchema().find(field => field.name === "caption_show").selector.select.options;
  assert.ok(choices.some(option => option.value === "current_date"));
  assert.ok(choices.some(option => option.value === "current_time"));
});

test("captions at the same position stack without discarding individual styles", () => withFakeDocument(() => {
  const { card, container } = captionCard({ captions: [
    { show: ["description"], font_size: "16px" },
    { show: ["camera_model"], font_size: "24px" },
  ] });
  card._renderCaptions({ caption_frames: [{ description: "Photo", camera_model: "Camera" }] }, false);
  const photo = container.children[1];
  assert.equal(photo.children.length, 1);
  const boxes = photo.children[0]._captionStack.children;
  assert.equal(boxes.length, 2);
  assert.equal(boxes[0]._captionFontSize, "16px");
  assert.equal(boxes[1]._captionFontSize, "24px");
}));

test("captions sharing an edge have nonoverlapping layout areas inside each paired photo", () => {
  const card = Object.create(Card.prototype);
  const regions = [
    [0, 0, 0], [0, 2, 0], [2, 0, 0], [0, 0, 1], [2, 0, 1],
  ].map(([row, column, half]) => ({ style: {}, _captionRow: row, _captionColumn: column,
    _captionHalf: half, _captionOrientation: "horizontal" }));
  card._layoutCaptionRegions({ children: regions });
  assert.equal(regions[0].style.left, "0%");
  assert.equal(regions[0].style.right, "75%");
  assert.equal(regions[1].style.left, "25%");
  assert.equal(regions[1].style.right, "50%");
  assert.equal(regions[0].style.bottom, "50%");
  assert.equal(regions[2].style.top, "50%");
  assert.equal(regions[3].style.left, "50%");
  assert.equal(regions[4].style.top, "50%");
});

test("whole-frame clocks reserve space above per-image metadata on both pair orientations", () => {
  const card = Object.create(Card.prototype);
  for (const orientation of ["horizontal", "vertical"]) {
    const regions = [
      { style: {}, _captionRow: 0, _captionColumn: 2, _captionHalf: 0, _captionOrientation: null },
      { style: {}, _captionRow: 2, _captionColumn: 0, _captionHalf: 0, _captionOrientation: orientation },
      { style: {}, _captionRow: 2, _captionColumn: 0, _captionHalf: 1, _captionOrientation: orientation },
    ];
    card._layoutCaptionRegions({ children: regions });
    const clockBottom = 100 - Number.parseFloat(regions[0].style.bottom);
    const firstCaptionTop = Number.parseFloat(regions[1].style.top);
    assert.ok(clockBottom <= firstCaptionTop);
    assert.equal(regions[0].style.top, "0%");
    assert.equal(regions[2].style.bottom, "0%");
  }
});

test("automatic clock format respects HA's system locale preference", () => {
  const previousNavigator = context.navigator;
  context.navigator = { language: "en-GB" };
  try {
    const card = Object.create(Card.prototype);
    card._hass = { locale: { language: "en-US", time_format: "system" }, config: { time_zone: "UTC" } };
    assert.equal(card._formatCurrentTime(new Date("2026-09-29T17:30:00Z"), { time_format: "auto" }), "17:30");
  } finally {
    context.navigator = previousNavigator;
  }
});

test("a whole-frame clock stacks with metadata at the same corner in either insertion order", () => withFakeDocument(() => {
  for (const clockFirst of [true, false]) {
    const photo = { show: ["camera_model"], position: "bottom-left" };
    const clock = { show: ["current_time"], position: "bottom-left", font_size: "22px" };
    const { card } = captionCard({ captions: clockFirst ? [clock, photo] : [photo, clock] });
    const layer = new FakeElement();
    card._syncCaptionLayer(layer, card._captionPlan({ pair_orientation: "horizontal",
      caption_frames: [{ camera_model: "First" }, { camera_model: "Second" }] }), "photo");
    assert.equal(layer.children.length, 2);
    const first = layer.children.find(region => region._captionHalf === 0);
    const second = layer.children.find(region => region._captionHalf === 1);
    assert.equal(first._captionStack.children.length, 2);
    assert.equal(second._captionStack.children.length, 1);
    assert.equal(first.style.right, "50%");
    assert.equal(second.style.left, "50%");
  }
}));

test("a global centered caption reserves horizontal space between paired captions", () => {
  const card = Object.create(Card.prototype);
  const regions = [
    { style: {}, _captionRow: 2, _captionColumn: 1, _captionHalf: 0, _captionOrientation: "horizontal" },
    { style: {}, _captionRow: 2, _captionColumn: 1, _captionHalf: 1, _captionOrientation: "horizontal" },
    { style: {}, _captionRow: 2, _captionColumn: 1, _captionHalf: 0, _captionOrientation: null },
  ];
  card._layoutCaptionRegions({ children: regions });
  assert.ok(100 - Number.parseFloat(regions[0].style.right) <= Number.parseFloat(regions[2].style.left));
  assert.ok(100 - Number.parseFloat(regions[2].style.right) <= Number.parseFloat(regions[1].style.left));
});

test("legacy vertical-pair captions retain the full available area in both photos", () => {
  const card = Object.create(Card.prototype);
  const regions = [0, 1].map(half => ({ style: {}, _captionRow: 2, _captionColumn: 0,
    _captionHalf: half, _captionOrientation: "vertical" }));
  card._layoutCaptionRegions({ children: regions });
  assert.equal(regions[0].style.top, "0%");
  assert.equal(regions[0].style.bottom, "50%");
  assert.equal(regions[1].style.top, "50%");
  assert.equal(regions[1].style.bottom, "0%");
});

test("issue 31 custom date plus REL formatting works in legacy and multiple captions", () => {
  const previousDate = context.Date;
  const now = new Date("2026-08-27T12:00:00Z");
  context.Date = class extends Date { static now() { return now.getTime(); } };
  try {
    const card = Object.create(Card.prototype);
    card._hass = { locale: { language: "en-GB" }, config: { time_zone: "UTC" } };
    const caption = { show: ["date"], date_format: "DD MMMM YYYY - REL" };
    for (const configuration of [{ caption }, { captions: [caption] }]) {
      card.setConfig({ entity: "camera.test", ...configuration });
      const lines = card._captionLines({ captured_at: "2024-08-27T12:00:00Z" }, card._captionConfigs()[0], now);
      assert.equal(lines[0], "27 August 2024 - 2 years ago");
      assert.equal(card._formatDate("2024-08-27T12:00:00Z", "YY"), "24");
    }
  } finally {
    if (previousDate === undefined) delete context.Date;
    else context.Date = previousDate;
  }
});

test("today's date has its own preset or custom format without changing photo dates", () => {
  const card = Object.create(Card.prototype);
  card._hass = { locale: { language: "en-GB" }, config: { time_zone: "UTC" } };
  const caption = card._normalizeCaption({
    show: ["date", "current_date"], date_format: "year", current_date_format: "DD MMMM YYYY",
  });
  const lines = card._captionLines({ captured_at: "1995-06-01T12:00:00Z" }, caption, new Date("2026-09-29T12:00:00Z"));
  assert.equal(JSON.stringify(lines), '["1995","29 September 2026"]');
  const preset = { ...caption, current_date_format: "month_year" };
  assert.equal(card._captionLines({}, { ...preset, show: ["current_date"] }, new Date("2026-09-29T12:00:00Z"))[0], "September 2026");
  assert.equal(card._normalizeCaption({ show: ["current_date"], date_format: "YYYY" }).current_date_format, "YYYY");
});

test("date format editor preserves REL and independently saves today's format", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", caption: { show: ["date", "current_date"], date_format: "DD MMMM YYYY - REL" } });
  const schema = editor._captionSchema();
  for (const name of ["caption_date_format", "caption_current_date_format"]) {
    const field = schema.find(item => item.name === name);
    assert.equal(field.selector.select.custom_value, true);
    assert.ok(field.selector.select.options.some(option => option.value.includes("REL")));
  }
  assert.equal(editor._computeLabel({ name: "caption_current_date_format" }), "Today's date format");
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_current_date_format: "weekday" } } });
  assert.equal(saved.caption.date_format, "DD MMMM YYYY - REL");
  assert.equal(saved.caption.current_date_format, "weekday");
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_current_date_format: "medium" } } });
  assert.equal(saved.caption.current_date_format, "medium");
  editor.setConfig(JSON.parse(JSON.stringify(saved)));
  assert.equal(editor._captionData().caption_current_date_format, "medium");
  assert.equal(editor._captionData().caption_date_format, "DD MMMM YYYY - REL");
  const todayOnly = editor._captionSchema({ show: ["current_date"] });
  assert.ok(todayOnly.some(field => field.name === "caption_current_date_format"));
  assert.ok(!todayOnly.some(field => field.name === "caption_date_format"));
});

test("weather captions require an explicitly selected weather entity or sensor", () => {
  const card = Object.create(Card.prototype);
  card._hass = { states: { "weather.home": { state: "sunny", attributes: { temperature: 20 } } } };
  for (const entity of [undefined, "", "light.example", "weather.", "sensor.bad id"]) {
    const caption = card._normalizeCaption({ show: ["weather"], weather_entity: entity });
    assert.equal(caption.weather_entity, null);
    assert.equal(JSON.stringify(card._captionLines({}, caption)), '[]');
  }
  assert.equal(card._normalizeCaption({ show: ["weather"], weather_entity: " sensor.outdoor_temperature " }).weather_entity, "sensor.outdoor_temperature");
});

test("weather captions use HA formatters for conditions, temperatures, and sensor units", () => {
  const card = Object.create(Card.prototype);
  const weather = { entity_id: "weather.home", state: "partlycloudy", attributes: { temperature: 22.5, temperature_unit: "C" } };
  const sensor = { entity_id: "sensor.outdoor_temperature", state: "22.5", attributes: { unit_of_measurement: "C" } };
  card._hass = {
    states: { "weather.home": weather, "sensor.outdoor_temperature": sensor },
    formatEntityState: entity => entity === weather ? "Partly cloudy" : "22.5 C",
    formatEntityAttributeValue: (entity, attribute) => {
      assert.equal(entity, weather);
      assert.equal(attribute, "temperature");
      return "22.5 C";
    },
  };
  assert.equal(card._weatherCaption({ weather_entity: "weather.home" }), "Partly cloudy, 22.5 C");
  assert.equal(card._weatherCaption({ weather_entity: "sensor.outdoor_temperature" }), "22.5 C");
});

test("weather captions handle unavailable entities, missing temperatures, and zero", () => {
  const card = Object.create(Card.prototype);
  card._hass = { locale: { language: "en" }, states: {} };
  const caption = { weather_entity: "weather.home" };
  assert.equal(card._weatherCaption(caption), "");
  for (const state of ["unknown", "unavailable", ""]) {
    card._hass.states["weather.home"] = { state, attributes: {} };
    assert.equal(card._weatherCaption(caption), "");
  }
  card._hass.states["weather.home"] = { state: "sunny", attributes: { temperature: 0, temperature_unit: "C" } };
  assert.equal(card._weatherCaption(caption), "Sunny, 0 C");
  for (const temperature of [undefined, null, NaN, Infinity, "20"]) {
    card._hass.states["weather.home"].attributes.temperature = temperature;
    assert.equal(card._weatherCaption(caption), "Sunny");
  }
  card._hass.states["sensor.outdoor"] = { state: "19.2", attributes: { unit_of_measurement: "C" } };
  assert.equal(card._weatherCaption({ weather_entity: "sensor.outdoor" }), "19.2 C");
});

test("weather display modes show a colored icon or only the temperature", () => {
  const card = Object.create(Card.prototype);
  const weather = { entity_id: "weather.home", state: "partlycloudy", attributes: { temperature: 12.9 } };
  card._hass = {
    states: { "weather.home": weather, "sensor.outdoor": { state: "11.5", attributes: {} } },
    formatEntityState: entity => entity === weather ? "Partly cloudy" : "11.5 °C",
    formatEntityAttributeValue: () => "12.9 °C",
  };
  const caption = display => card._normalizeCaption({ show: ["weather"], weather_entity: "weather.home", weather_display: display });
  assert.equal(caption(undefined).weather_display, "condition_temperature");
  assert.equal(caption("bogus").weather_display, "condition_temperature");
  assert.equal(card._weatherCaption(caption("condition_temperature")), "Partly cloudy, 12.9 °C");
  assert.equal(card._weatherCaption(caption("temperature")), "12.9 °C");
  assert.equal(JSON.stringify(card._weatherCaption(caption("icon_temperature"))),
    '{"icon":"yr/partlycloudy_day","label":"Partly cloudy","text":"12.9 °C"}');
  card._hass.states["sun.sun"] = { state: "below_horizon" };
  assert.equal(card._weatherCaption(caption("icon_temperature")).icon, "yr/partlycloudy_night");
  // A condition without an icon keeps its text; a sensor has no condition.
  weather.state = "volcanic-ash";
  assert.equal(card._weatherCaption(caption("icon_temperature")), "Partly cloudy, 12.9 °C");
  assert.equal(card._weatherCaption({ ...caption("icon_temperature"), weather_entity: "sensor.outdoor" }), "11.5 °C");
  weather.state = "rainy";
  delete weather.attributes.temperature;
  assert.equal(card._weatherCaption(caption("temperature")), "");
  assert.equal(JSON.stringify(card._weatherCaption(caption("icon_temperature"))),
    '{"icon":"yr/rain","label":"Partly cloudy","text":""}');
});

test("weather icons come from the chosen icon set", () => {
  const card = Object.create(Card.prototype);
  const weather = { state: "partlycloudy", attributes: { temperature: 3 } };
  card._hass = { states: { "weather.home": weather }, formatEntityState: () => "Partly cloudy", formatEntityAttributeValue: () => "3 °C" };
  const caption = icons => card._normalizeCaption({
    show: ["weather"], weather_entity: "weather.home", weather_display: "icon_temperature", weather_icons: icons,
  });
  assert.equal(caption(undefined).weather_icons, "yr");
  assert.equal(caption("bogus").weather_icons, "yr");
  assert.equal(card._weatherCaption(caption("meteocons")).icon, "meteocons/partly-cloudy-day");
  const day = card._weatherCaption(caption("home_assistant"));
  assert.equal(day.icon, undefined);
  assert.match(day.svg, /^<svg [^>]*viewBox="0 0 17 17">/);
  assert.match(day.svg, /class="sun"/);
  assert.match(day.svg, /class="cloud-front"/);
  card._hass.states["sun.sun"] = { state: "below_horizon" };
  assert.equal(card._weatherCaption(caption("meteocons")).icon, "meteocons/partly-cloudy-night");
  assert.match(card._weatherCaption(caption("home_assistant")).svg, /class="moon"/);
  // Home Assistant draws no exceptional icon, so the text stays.
  weather.state = "exceptional";
  assert.equal(card._weatherCaption(caption("home_assistant")), "Partly cloudy, 3 °C");
  assert.equal(card._weatherCaption(caption("meteocons")).icon, "meteocons/code-red");
});

test("every Home Assistant weather condition has a bundled icon in each set", () => {
  const conditions = [
    "clear-night", "cloudy", "exceptional", "fog", "hail", "lightning", "lightning-rainy",
    "partlycloudy", "pouring", "rainy", "snowy", "snowy-rainy", "sunny", "windy", "windy-variant",
  ];
  const sets = vm.runInContext("WEATHER_ICON_SETS", context);
  const folder = path.join(path.dirname(filename), "weather");
  const used = new Set();
  for (const icons of Object.values(sets)) {
    assert.equal(JSON.stringify(Object.keys(icons).sort()), JSON.stringify([...conditions, "partlycloudy-night"].sort()));
    Object.values(icons).forEach(icon => used.add(icon));
  }
  const bundled = ["yr", "meteocons"].flatMap(set => fs.readdirSync(path.join(folder, set))
    .filter(file => file.endsWith(".svg")).map(file => `${set}/${file.slice(0, -4)}`));
  assert.equal(JSON.stringify(bundled.sort()), JSON.stringify([...used].sort()));
  for (const icon of used) {
    assert.match(fs.readFileSync(path.join(folder, `${icon}.svg`), "utf8"), /^<svg /);
  }
  const render = vm.runInContext("homeAssistantWeatherSvg", context);
  for (const condition of conditions.filter(name => name !== "exceptional")) {
    assert.match(render(condition, false), /<path class="/, condition);
  }
  assert.equal(render("exceptional", false), null);
  assert.equal((render("pouring", false).match(/class="rain"/g) || []).length, 6);
  assert.match(render("snowy-rainy", false), /class="snow"/);
  const license = fs.readFileSync(path.join(folder, "LICENSE"), "utf8");
  assert.match(license, /Copyright \(c\) 2015-2017 Yr/);
  assert.match(license, /Copyright \(c\) 2020-present Bas Milius/);
  assert.match(license, /home-assistant\/frontend/);
  assert.match(fs.readFileSync(path.join(folder, "LICENSE-home-assistant.md"), "utf8"), /^Apache License/);
  const init = fs.readFileSync(path.join(__dirname, "../custom_components/album_slideshow/__init__.py"), "utf8");
  assert.ok(init.includes('CARD_STATIC_PATH = "/album_slideshow_static"'));
  assert.equal(vm.runInContext("WEATHER_ICON_PATH", context), "/album_slideshow_static/weather");
});

test("icon weather lines render the icon before the temperature", () => withFakeDocument(() => {
  const hass = {
    locale: { language: "en" },
    states: { "weather.home": { state: "sunny", attributes: { temperature: 20 } } },
    formatEntityState: () => "Sunny", formatEntityAttributeValue: () => "20 °C",
  };
  const weatherLine = icons => {
    const { card, container } = captionCard({ caption: {
      show: ["weather"], weather_entity: "weather.home", weather_display: "icon_temperature", weather_icons: icons,
    } }, hass);
    card._renderCaptions({ caption_frames: [{}] }, false);
    return captionBoxes(container.children[0])[0].children[0];
  };
  const line = weatherLine("yr");
  const [icon] = line.children;
  assert.equal(icon.localName, "img");
  assert.equal(icon.className, "cap-icon");
  assert.equal(icon.alt, "Sunny");
  assert.equal(icon.src, `/album_slideshow_static/weather/yr/clearsky_day.svg?v=${vm.runInContext("VERSION", context)}`);
  assert.equal(line.childNodes[1].textContent, "20 °C");
  const native = weatherLine("home_assistant");
  const [svgIcon] = native.children;
  assert.equal(svgIcon.localName, "span");
  assert.equal(svgIcon.className, "cap-icon");
  assert.match(svgIcon.innerHTML, /^<svg [\s\S]*class="sun"/);
  assert.equal(svgIcon.src, undefined);
  assert.equal(native.textContent, "20 °C");
}));

test("icon weather captions switch to the night icon at sunset", () => {
  const card = Object.create(Card.prototype);
  card.setConfig({ entity: "camera.test", captions: [{
    show: ["weather"], weather_entity: "weather.home", weather_display: "icon_temperature",
  }] });
  card._rendered = true;
  card._captionData = { caption_frames: [{}] };
  card._hass = { states: { "weather.home": { state: "partlycloudy", attributes: {} }, "sun.sun": { state: "above_horizon" } } };
  card._maybeSwap = () => {};
  const updates = [];
  card._renderCaptions = () => updates.push(true);
  card.hass = { ...card._hass, states: { ...card._hass.states, "sun.sun": { state: "above_horizon", attributes: { elevation: 3 } } } };
  assert.equal(updates.length, 0);
  card.hass = { ...card._hass, states: { ...card._hass.states, "sun.sun": { state: "below_horizon" } } };
  assert.equal(updates.length, 1);
});

test("the editor offers weather display for weather entities and saves non-default choices", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", caption: { show: ["weather"], weather_entity: "sensor.outdoor" } });
  assert.ok(!editor._captionSchema().some(field => field.name === "caption_weather_display"));
  editor.setConfig({ entity: "camera.test", caption: { show: ["weather"], weather_entity: "weather.home" } });
  const field = editor._captionSchema().find(item => item.name === "caption_weather_display");
  assert.equal(JSON.stringify(field.selector.select.options.map(option => option.value)),
    '["condition_temperature","icon_temperature","temperature"]');
  assert.equal(editor._computeLabel({ name: "caption_weather_display" }), "Weather display");
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_weather_display: "icon_temperature" } } });
  assert.equal(saved.caption.weather_display, "icon_temperature");
  const icons = editor._captionSchema(saved.caption).find(item => item.name === "caption_weather_icons");
  assert.equal(JSON.stringify(icons.selector.select.options.map(option => option.value)), '["yr","meteocons","home_assistant"]');
  assert.equal(editor._computeLabel({ name: "caption_weather_icons" }), "Weather icons");
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_weather_icons: "home_assistant" } } });
  assert.equal(saved.caption.weather_icons, "home_assistant");
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_weather_icons: "yr" } } });
  assert.equal(saved.caption.weather_icons, undefined);
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_weather_display: "condition_temperature" } } });
  assert.equal(saved.caption.weather_display, undefined);
  assert.ok(!editor._captionSchema(saved.caption).some(item => item.name === "caption_weather_icons"));
});

test("weather-only overlays appear once over a paired slide", () => withFakeDocument(() => {
  const { card } = captionCard({ captions: [{ show: ["weather"], weather_entity: "weather.home" }] }, {
    locale: { language: "en" }, states: { "weather.home": { state: "sunny", attributes: {} } },
  });
  const plan = card._captionPlan({ pair_orientation: "horizontal", caption_frames: [{}, {}] });
  assert.equal(JSON.stringify(plan.map(region => region.orientation)), "[null]");
}));

test("selected weather updates captions while the displayed photo is held", () => {
  const card = Object.create(Card.prototype);
  card.setConfig({ entity: "camera.test", captions: [{ show: ["weather"], weather_entity: "weather.home" }] });
  card._rendered = true;
  card._captionData = { paused: true, caption_frames: [{ description: "Displayed photo" }] };
  card._hass = { locale: { language: "en" }, states: { "weather.home": { state: "sunny", attributes: {} } } };
  card._maybeSwap = () => {};
  card._loadAndSwap = () => { throw new Error("Weather must not fetch a new slide"); };
  const updates = [];
  card._renderCaptions = (data, fade) => updates.push({ data, fade });
  card.hass = { ...card._hass, states: { ...card._hass.states, "sensor.other": { state: "20" } } };
  assert.equal(updates.length, 0);
  card.hass = { ...card._hass, states: { ...card._hass.states, "weather.home": { state: "rainy", attributes: {} } } };
  assert.equal(updates.length, 1);
  assert.equal(updates[0].data, card._captionData);
  assert.equal(updates[0].fade, false);
  card.hass = { ...card._hass, states: { ...card._hass.states, "weather.home": { state: "unavailable", attributes: {} } } };
  assert.equal(updates.length, 2);
});

test("weather selector is conditional, required, and saves independently per caption", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", caption: { show: ["date"] } });
  assert.ok(!editor._captionSchema().some(field => field.name === "caption_weather_entity"));
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_show: ["weather"] } } });
  const field = editor._captionSchema().find(item => item.name === "caption_weather_entity");
  assert.equal(field.required, true);
  assert.equal(JSON.stringify(field.selector.entity.filter), '[{"domain":["weather","sensor"]}]');
  assert.equal(editor._captionData().caption_weather_entity, "");
  assert.ok(!editor._captionSchema().some(item => item.name === "caption_per_image"));
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_weather_entity: "weather.home" } } });
  assert.equal(saved.caption.weather_entity, "weather.home");
  editor._addCaption(0);
  assert.equal(saved.captions[1].weather_entity, "weather.home");
  editor._captionChanged(1, { stopPropagation() {}, detail: { value: { caption_weather_entity: "sensor.outdoor_temperature" } } });
  assert.equal(saved.captions[0].weather_entity, "weather.home");
  assert.equal(saved.captions[1].weather_entity, "sensor.outdoor_temperature");
  editor._valueChanged({ stopPropagation() {}, detail: { value: editor._data() } });
  assert.equal(saved.captions[1].weather_entity, "sensor.outdoor_temperature");
});

test("caption content uses HA draggable chips and retains reordered content", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", captions: [
    { show: ["date", "location", "camera"], position: "bottom-right", date_format: "DD MMMM YYYY - REL" },
    { show: ["weather"], weather_entity: "weather.home" },
  ] });
  const selector = editor._captionSchema().find(field => field.name === "caption_show").selector.select;
  assert.equal(selector.multiple, true);
  assert.equal(selector.reorder, true);
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: {
    caption_show: ["camera", "date", "location"],
  } } });
  assert.equal(JSON.stringify(saved.captions[0].show), '["camera","date","location"]');
  assert.equal(saved.captions[0].position, "bottom-right");
  assert.equal(saved.captions[0].date_format, "DD MMMM YYYY - REL");
  assert.equal(saved.captions[1].weather_entity, "weather.home");
  editor.setConfig(JSON.parse(JSON.stringify(saved)));
  assert.equal(JSON.stringify(editor._captionData().caption_show), '["camera","date","location"]');
  const card = Object.create(Card.prototype);
  card._hass = { locale: { language: "en-GB" } };
  const lines = card._captionLines({ camera_model: "Test camera", captured_at: "2024-08-27T12:00:00Z", location: "Test place" }, {
    ...card._normalizeCaption(saved.captions[0]), date_format: "year",
  });
  assert.equal(JSON.stringify(lines), '["Test camera","2024","Test place"]');
});

test("caption headers show placement as title and ordered content as subtitle", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", captions: [
    { show: ["date", "location", "camera"], position: "bottom-right" },
    { show: ["current_time"], position: "top-left", enabled: false },
  ] });
  const items = [0, 1].map(() => {
    const nodes = { ".caption-title": {}, ".caption-meta": {}, summary: {
      setAttribute(name, value) { this[name] = value; },
    }, ".caption-controls": {}, ".caption-options": {}, ".caption-content-selector": {} };
    return { nodes, classList: { toggle() {} }, querySelector: selector => nodes[selector] };
  });
  editor.shadowRoot = { querySelector: () => ({ children: items }) };
  editor._updateCaptionContentPicker = () => {};
  editor._renderCaptionEditors();
  assert.equal(items[0].nodes[".caption-title"].textContent, "Bottom right");
  assert.equal(items[0].nodes[".caption-meta"].textContent, "Photo date, Location, Camera (make and model)");
  assert.equal(items[0].nodes[".caption-meta"].title, items[0].nodes[".caption-meta"].textContent);
  assert.equal(items[1].nodes[".caption-title"].textContent, "Top left (off)");
  assert.equal(items[1].nodes[".caption-meta"].textContent, "Current time");
  assert.match(items[0].nodes.summary["aria-label"], /^Caption 1: Bottom right\./);
});

test("tile-style content picker reorder persists only the targeted caption", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", captions: [
    { show: ["date", "location", "camera"], position: "bottom-right", date_format: "DD MMMM YYYY - REL" },
    { show: ["current_time"], time_format: "24h" },
  ] });
  const saved = [];
  editor.dispatchEvent = event => saved.push(event.detail.config);
  let stopped = false;
  editor._moveCaptionContent(0, { stopPropagation() { stopped = true; }, detail: { oldIndex: 2, newIndex: 0 } });
  assert.equal(stopped, true);
  assert.equal(JSON.stringify(saved[0].captions[0].show), '["camera","date","location"]');
  assert.equal(saved[0].captions[0].date_format, "DD MMMM YYYY - REL");
  assert.equal(saved[0].captions[1].time_format, "24h");
  for (const [oldIndex, newIndex] of [[0, 0], [-1, 0], [0, 3], [undefined, 0], [0, "2"]]) {
    editor._moveCaptionContent(0, { stopPropagation() {}, detail: { oldIndex, newIndex } });
  }
  assert.equal(saved.length, 1);
});

test("re-rendering the same photo fades instead of playing a new transition", () => {
  const requests = [];
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test" };
  card._loadGeneration = 0;
  card._displayedPhotoIds = ["p1"];
  const attrs = { frame_id: 2, hidden_revision: 0 };
  card._hass = { states: { "camera.test": { attributes: attrs } } };
  const swaps = [];
  card._performSwap = (...args) => swaps.push(args[4]);
  card._startVideo = () => {};
  card._refreshPhotoControls = () => {};
  const load = (frameId, photoIds) => {
    attrs.frame_id = frameId;
    card._loadAndSwap(`/f${frameId}.jpg`, "cover", false, null, {
      entityId: "camera.test", frameId, hiddenRevision: 0, photoIds,
    });
    requests.at(-1).onload();
  };
  load(2, ["p1"]);
  load(3, ["p2"]);
  load(4, ["p2", "p3"]);
  assert.equal(JSON.stringify(swaps), "[true,false,false]");
});

function videoCardFixture(config = {}) {
  const requests = [];
  const elements = new Map();
  const makeElement = () => {
    const classes = new Set();
    return {
      src: "",
      classes,
      classList: {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
      },
      removeAttribute(name) { if (name === "src") this.src = ""; },
      replaceChildren() {},
      appendChild(element) { elements.set(element.id, element); },
      remove() { elements.delete(this.id); },
    };
  };
  for (const id of ["a", "b", "blur-a", "blur-b", "captions", "stage"]) {
    elements.set(id, makeElement());
  }
  const video = Object.assign(makeElement(), {
    paused: true,
    plays: 0,
    playResults: [],
    getAttribute(name) { return name === "src" ? this.src || null : null; },
    play() {
      this.plays += 1;
      const result = this.playResults.shift();
      if (result) return result;
      this.paused = false;
      return Promise.resolve();
    },
    pause() { this.paused = true; },
    load() {},
  });
  elements.set("video", video);
  const icon = { icon: "", setAttribute(name, value) { this[name] = value; } };
  const sound = Object.assign(makeElement(), {
    hidden: true,
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    querySelector: () => icon,
    icon,
  });
  elements.set("sound", sound);
  context.document = { createElement: makeElement };
  context.Image = class { constructor() { requests.push(this); } };
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", fit: "auto", transition: "none", duration: 0, videos: true, video_audio: "off", ...config };
  card.shadowRoot = { getElementById: id => elements.get(id) };
  card._loadGeneration = 0;
  card._showing = "a";
  card._holdSwapsUntil = 0;
  card._displayedPhotoIds = [];
  const attributes = {
    entry_id: "test",
    frame_id: 1,
    hidden_revision: 0,
    fill_mode: "blur",
    displayed_photo_ids: ["clip"],
    entity_picture: "/camera.jpg?frame=1",
    media_kind: "video",
    video_url: "/api/album_slideshow/video/test/clip?authSig=x",
  };
  card._hass = { states: { "camera.test": { attributes } } };
  const show = frameId => {
    attributes.frame_id = frameId;
    attributes.entity_picture = `/camera.jpg?frame=${frameId}`;
    card._maybeSwap();
    requests.at(-1).onload();
  };
  return { card, attributes, video, sound, show };
}

test("a video slide plays over its poster once the poster has loaded", () => {
  const { attributes, video, show } = videoCardFixture();
  show(1);
  assert.equal(video.src, attributes.video_url);
  assert.equal(video.muted, true);
  assert.equal(video.loop, true);
  assert.equal(video.plays, 1);
  assert.ok(video.classes.has("fit-contain"));
  // Revealed only once frames are actually playing, so a slow or failing
  // clip leaves the poster visible.
  assert.ok(!video.classes.has("show"));
  video.onplaying();
  assert.ok(video.classes.has("show"));
});

test("auto fit uses the camera's video fill mode for video slides only", () => {
  const { card, attributes, video, show } = videoCardFixture();
  Object.assign(attributes, { fill_mode: "cover", video_fill_mode: "contain" });
  show(1);
  assert.ok(video.classes.has("fit-contain"));
  assert.equal(card._resolvedFit({ ...attributes, media_kind: "image" }).fit, "cover");
  assert.equal(card._resolvedFit({ ...attributes, media_kind: "live_photo" }).fit, "cover");
});

test("the next photo stops the clip and drops its source", () => {
  const { attributes, video, show } = videoCardFixture();
  show(1);
  video.onplaying();
  Object.assign(attributes, { media_kind: "image", video_url: null, displayed_photo_ids: ["photo"] });
  show(2);
  assert.equal(video.src, "");
  assert.equal(video.paused, true);
  assert.ok(!video.classes.has("show"));
});

test("a stale clip cannot reveal itself after the slide changed", () => {
  const { card, video, show } = videoCardFixture();
  show(1);
  const stalePlaying = video.onplaying;
  card._loadGeneration += 1;
  stalePlaying();
  assert.ok(!video.classes.has("show"));
});

test("videos follow the slideshow pause switch", () => {
  const { attributes, card, video, show } = videoCardFixture();
  attributes.paused = true;
  show(1);
  assert.equal(video.plays, 0);
  video.onloadeddata();
  assert.ok(video.classes.has("show"));
  attributes.paused = false;
  card._maybeSwap();
  assert.equal(video.plays, 1);
  // Unrelated state updates don't re-trigger playback.
  card._maybeSwap();
  assert.equal(video.plays, 1);
  attributes.paused = true;
  card._maybeSwap();
  assert.equal(video.paused, true);
});

test("cards with videos turned off show only the poster", () => {
  const { video, show } = videoCardFixture({ videos: false });
  show(1);
  assert.equal(video.src, "");
  assert.equal(video.plays, 0);
});

test("the visual editor round-trips the video setting", () => {
  context.CustomEvent = class {
    constructor(type, options) { this.type = type; this.detail = options.detail; }
  };
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", videos: false });
  const appearance = editor._schema().find(section => section.title === "Appearance");
  assert.ok(appearance.schema.find(field => field.name === "videos"));
  assert.equal(editor._data().videos, false);
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._valueChanged({ stopPropagation() {}, detail: { value: editor._data() } });
  assert.equal(saved.videos, false);
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._data(), videos: true } } });
  assert.equal(saved.videos, undefined);
});

test("re-rendering the same clip lets it play on", () => {
  const { attributes, video, show } = videoCardFixture();
  show(1);
  video.onplaying();
  // A metadata refresh re-renders the slide; the server keeps the URL.
  show(2);
  assert.equal(video.src, attributes.video_url);
  assert.equal(video.plays, 1);
  assert.ok(video.classes.has("show"));
});

test("a re-render before the clip starts still reveals it", () => {
  const { video, show } = videoCardFixture();
  show(1);
  show(2);
  video.onplaying();
  assert.ok(video.classes.has("show"));
});

test("captions can show the file name, path, and video version", () => {
  const card = Object.create(Card.prototype);
  card._hass = { locale: { language: "en" } };
  const lines = card._captionLines(
    { filename: "IMG_1.MOV", path: "/library/2024/IMG_1.MOV", video_version: "transcoded", video_bitrate_mbps: 3.14 },
    { show: ["filename", "path", "video_version"] },
  );
  assert.equal(JSON.stringify(lines), '["IMG_1.MOV","/library/2024/IMG_1.MOV","Transcoded video · 3.1 Mbps"]');
  // Photos have no video version, and missing values leave no empty line.
  assert.equal(card._captionLines({ filename: " " }, { show: ["filename", "path", "video_version"] }).length, 0);
  assert.equal(card._videoVersionCaption({ video_version: "original" }), "Original video");
  assert.equal(card._videoVersionCaption({ video_bitrate_mbps: 12 }), "Video · 12 Mbps");
});

test("path captions read the separate current_path attribute", () => {
  const card = Object.create(Card.prototype);
  const single = card._buildCaptionFrames({ caption_frames: [{ filename: "a.jpg" }], current_path: "/lib/a.jpg" });
  assert.equal(single[0].path, "/lib/a.jpg");
  const pair = card._buildCaptionFrames({
    caption_frames: [{ filename: "a.jpg" }, { filename: "b.jpg" }],
    current_path: ["/lib/a.jpg", null],
  });
  assert.equal(pair[0].path, "/lib/a.jpg");
  assert.equal("path" in pair[1], false);
  // Older integrations without the attribute leave frames untouched.
  const frames = [{ filename: "a.jpg" }];
  assert.equal(card._buildCaptionFrames({ caption_frames: frames })[0], frames[0]);
});

test("a Live Photo's motion plays once, then fades back to the still", () => {
  const { attributes, video, show } = videoCardFixture();
  attributes.media_kind = "live_photo";
  show(1);
  assert.equal(video.src, attributes.video_url);
  assert.equal(video.loop, false);
  video.onplaying();
  assert.ok(video.classes.has("show"));
  video.onended();
  assert.ok(!video.classes.has("show"));
});

test("without the sound option videos stay muted and show no speaker button", () => {
  const { video, sound, show } = videoCardFixture();
  show(1);
  assert.equal(video.muted, true);
  assert.equal(sound.hidden, true);
});

test("video sound plays unmuted when the browser allows it", () => {
  const { video, sound, show } = videoCardFixture({ video_audio: "on" });
  show(1);
  assert.equal(video.muted, false);
  assert.equal(sound.hidden, false);
  assert.equal(sound.icon.icon, "mdi:volume-high");
});

test("blocked sound falls back to muted playback and the button unmutes", async () => {
  const { card, video, sound, show } = videoCardFixture({ video_audio: "on" });
  const blocked = Object.assign(new Error("blocked"), { name: "NotAllowedError" });
  video.playResults.push(Promise.reject(blocked));
  show(1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(video.muted, true);
  assert.equal(video.plays, 2);
  assert.equal(sound.icon.icon, "mdi:volume-off");
  assert.equal(sound.attributes["aria-label"], "Unmute video");
  card._toggleVideoSound();
  assert.equal(video.muted, false);
  assert.equal(sound.icon.icon, "mdi:volume-high");
  // Muting by hand sticks for the following videos.
  card._toggleVideoSound();
  show(2);
  assert.equal(card._wantsVideoSound(), false);
});

test("the video length caption reads like a clock", () => {
  const card = Object.create(Card.prototype);
  card._hass = { locale: { language: "en" } };
  const lines = (frame) => card._captionLines(frame, { show: ["video_duration"] });
  assert.equal(JSON.stringify(lines({ video_duration: 110.1 })), '["1:50"]');
  assert.equal(JSON.stringify(lines({ video_duration: 3723 })), '["1:02:03"]');
  assert.equal(lines({ video_duration: null }).length, 0);
});

test("muted mode starts silent and the speaker button turns sound on", () => {
  const { card, attributes, video, sound, show } = videoCardFixture({ video_audio: "muted" });
  show(1);
  assert.equal(video.muted, true);
  assert.equal(sound.hidden, false);
  assert.equal(sound.icon.icon, "mdi:volume-off");
  card._toggleVideoSound();
  assert.equal(video.muted, false);
  // The choice carries over to the next video until the page reloads.
  attributes.video_url = "/api/album_slideshow/video/test/next?authSig=y";
  attributes.displayed_photo_ids = ["next"];
  show(2);
  assert.equal(video.src, attributes.video_url);
  assert.equal(video.muted, false);
});

test("video sound accepts the earlier true/false values", () => {
  for (const [value, expected] of [[undefined, "off"], [false, "off"], [true, "on"], ["muted", "muted"]]) {
    const card = Object.create(Card.prototype);
    card.setConfig({ entity: "camera.test", video_audio: value });
    assert.equal(card._config.video_audio, expected);
  }
  const card = Object.create(Card.prototype);
  assert.throws(() => card.setConfig({ entity: "camera.test", video_audio: "loud" }), /unknown video_audio mode/);
});

test("the visual editor round-trips the video sound setting", () => {
  context.CustomEvent = class {
    constructor(type, options) { this.type = type; this.detail = options.detail; }
  };
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", video_audio: true });
  assert.equal(editor._data().video_audio, "on");
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._data(), video_audio: "muted" } } });
  assert.equal(saved.video_audio, "muted");
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._data(), video_audio: "off" } } });
  assert.equal(saved.video_audio, undefined);
});

function viewerCardFixture() {
  const intervals = new Map();
  let nextInterval = 0;
  const previous = { setInterval: context.setInterval, clearInterval: context.clearInterval, document: context.document };
  context.setInterval = (callback, delay) => { intervals.set(++nextInterval, { callback, delay }); return nextInterval; };
  context.clearInterval = id => intervals.delete(id);
  const listeners = new Map();
  context.document = {
    visibilityState: "visible",
    addEventListener: (type, listener) => listeners.set(type, listener),
    removeEventListener: (type, listener) => { if (listeners.get(type) === listener) listeners.delete(type); },
  };
  const sent = [];
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test" };
  card._rendered = true;
  card._maybeSwap = () => {};
  card._setupPhotoControlsReveal = () => {};
  card._captionResizeObserver = { observe() {}, disconnect() {} };
  card._hass = {
    states: { "camera.test": { attributes: { entry_id: "album", pause_when_unwatched: true } } },
    callWS: message => { sent.push(message); return Promise.resolve(); },
  };
  const restore = () => Object.assign(context, previous);
  const setVisibility = state => { context.document.visibilityState = state; listeners.get("visibilitychange")?.(); };
  return { card, intervals, listeners, sent, restore, setVisibility };
}

test("a visible card checks in right away and then every 20 seconds", () => {
  const { card, intervals, sent, restore } = viewerCardFixture();
  try {
    card.isConnected = true;
    card.connectedCallback();
    assert.deepEqual(JSON.parse(JSON.stringify(sent)), [{ type: "album_slideshow/viewer_heartbeat", entry_id: "album" }]);
    assert.equal(intervals.size, 1);
    const [{ callback, delay }] = intervals.values();
    assert.equal(delay, 20000);
    callback();
    assert.equal(sent.length, 2);
    // Ordinary hass updates do not add extra check-ins or timers.
    card.hass = card._hass;
    assert.equal(sent.length, 2);
    assert.equal(intervals.size, 1);
  } finally {
    restore();
  }
});

test("hidden pages and removed cards stop checking in; returning resumes at once", () => {
  const { card, intervals, listeners, sent, restore, setVisibility } = viewerCardFixture();
  try {
    card.isConnected = true;
    card.connectedCallback();
    setVisibility("hidden");
    assert.equal(intervals.size, 0);
    assert.equal(sent.length, 1);
    setVisibility("visible");
    assert.equal(sent.length, 2);
    assert.equal(intervals.size, 1);
    card._controlsReveal = { dispose() {} };
    card.isConnected = false;
    card.disconnectedCallback();
    assert.equal(intervals.size, 0);
    assert.equal(listeners.size, 0);
    assert.equal(sent.length, 2);
  } finally {
    restore();
  }
});

test("check-ins wait for the camera's entry and follow a change of camera", () => {
  const { card, intervals, sent, restore } = viewerCardFixture();
  try {
    card.isConnected = true;
    const attrs = card._hass.states["camera.test"].attributes;
    delete attrs.entry_id;
    card.connectedCallback();
    assert.equal(sent.length, 0);
    assert.equal(intervals.size, 0);
    attrs.entry_id = "album";
    card.hass = card._hass;
    assert.equal(sent.length, 1);
    card._hass.states["camera.other"] = { attributes: { entry_id: "second", pause_when_unwatched: true } };
    card._config = { entity: "camera.other" };
    card.hass = card._hass;
    assert.equal(sent.at(-1).entry_id, "second");
    assert.equal(intervals.size, 1);
  } finally {
    restore();
  }
});

test("cards only check in while Pause when not viewed is on", () => {
  const { card, intervals, sent, restore } = viewerCardFixture();
  try {
    card.isConnected = true;
    const attrs = card._hass.states["camera.test"].attributes;
    attrs.pause_when_unwatched = false;
    card.connectedCallback();
    card.hass = card._hass;
    assert.equal(sent.length, 0);
    assert.equal(intervals.size, 0);
    attrs.pause_when_unwatched = true;
    card.hass = card._hass;
    assert.equal(sent.length, 1);
    assert.equal(intervals.size, 1);
    attrs.pause_when_unwatched = false;
    card.hass = card._hass;
    assert.equal(intervals.size, 0);
    assert.equal(sent.length, 1);
  } finally {
    restore();
  }
});

test("a failed check-in is swallowed and retried on the next beat", async () => {
  const { card, intervals, restore } = viewerCardFixture();
  try {
    let attempts = 0;
    card._hass.callWS = () => { attempts += 1; return Promise.reject(new Error("unknown_command")); };
    card.isConnected = true;
    card.connectedCallback();
    await new Promise(resolve => setImmediate(resolve));
    [...intervals.values()][0].callback();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(attempts, 2);
  } finally {
    restore();
  }
});

test("the editor offers Pause when not viewed beside Pause and drives its switch", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor._siblings = { paused: "switch.pause", pause_when_unwatched: "switch.pause_when_not_viewed" };
  editor._hass = { states: {
    "switch.pause": { state: "off", attributes: {} },
    "switch.pause_when_not_viewed": { state: "on", attributes: {} },
  } };
  const names = editor._liveSchema().map(field => field.name);
  assert.equal(JSON.stringify(names.slice(0, 2)), JSON.stringify(["live_paused", "live_pause_when_unwatched"]));
  assert.equal(editor._liveDataFromStates().live_pause_when_unwatched, true);
  editor._liveData = editor._liveDataFromStates();
  const calls = [];
  editor._hass.callService = (...args) => calls.push(args);
  editor.dispatchEvent = () => { throw new Error("Live setting leaked into card YAML"); };
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._liveData, live_pause_when_unwatched: false } } });
  assert.equal(JSON.stringify(calls), JSON.stringify([
    ["switch", "turn_off", { entity_id: "switch.pause_when_not_viewed" }],
  ]));
});

test("the editor offers Pair partner beside Orientation mismatch mode and drives its select", async () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor._config = { entity: "camera.album" };
  editor._hass = {
    entities: { "camera.album": { device_id: "device" } },
    callWS: async () => [
      { device_id: "device", unique_id: "entry_portrait_mode", entity_id: "select.orientation" },
      { device_id: "device", unique_id: "entry_pair_partner", entity_id: "select.partner" },
    ],
    states: {
      "select.orientation": { state: "pair", attributes: { options: ["pair", "single", "avoid"] } },
      "select.partner": { state: "same_day_other_years", attributes: { options: ["default", "same_day_other_years"] } },
    },
  };
  await editor._loadSiblings();
  assert.equal(editor._siblings.pair_partner, "select.partner");
  const fields = editor._liveSchema();
  const names = fields.map(field => field.name);
  assert.equal(names[names.indexOf("live_portrait_mode") + 1], "live_pair_partner");
  assert.equal(
    JSON.stringify(fields.find(field => field.name === "live_pair_partner").selector.select.options),
    JSON.stringify([
      { value: "default", label: "Default" },
      { value: "same_day_other_years", label: "Same Day Other Years" },
    ]),
  );
  assert.equal(editor._liveDataFromStates().live_pair_partner, "same_day_other_years");
  editor._liveData = editor._liveDataFromStates();
  const calls = [];
  editor._hass.callService = (...args) => calls.push(args);
  editor.dispatchEvent = () => { throw new Error("Live setting leaked into card YAML"); };
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._liveData, live_pair_partner: "default" } } });
  assert.equal(JSON.stringify(calls), JSON.stringify([
    ["select", "select_option", { entity_id: "select.partner", option: "default" }],
  ]));
});

test("the editor offers Blur brightness while the camera blurs and drives its number", async () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor._config = { entity: "camera.album" };
  editor._hass = {
    entities: { "camera.album": { device_id: "device" } },
    callWS: async () => [
      { device_id: "device", unique_id: "entry_blur_brightness", entity_id: "number.blur" },
    ],
    states: {
      "camera.album": { state: "idle", attributes: { fill_mode: "blur" } },
      "number.blur": { state: "60", attributes: { min: 0, max: 100, step: 5 } },
    },
  };
  await editor._loadSiblings();
  assert.equal(editor._siblings.blur_brightness, "number.blur");
  assert.ok(editor._liveSchema().some(field => field.name === "live_blur_brightness"));
  assert.equal(editor._liveDataFromStates().live_blur_brightness, 60);
  editor._liveData = editor._liveDataFromStates();
  const calls = [];
  editor._hass.callService = (...args) => calls.push(args);
  editor.dispatchEvent = () => { throw new Error("Live setting leaked into card YAML"); };
  editor._valueChanged({ stopPropagation() {}, detail: { value: { ...editor._liveData, live_blur_brightness: 40 } } });
  assert.equal(JSON.stringify(calls), JSON.stringify([
    ["number", "set_value", { entity_id: "number.blur", value: 40 }],
  ]));
  const attributes = editor._hass.states["camera.album"].attributes;
  Object.assign(attributes, { fill_mode: "cover", video_fill_mode: "blur" });
  assert.ok(editor._liveSchema().some(field => field.name === "live_blur_brightness"));
  attributes.video_fill_mode = "cover";
  assert.ok(!editor._liveSchema().some(field => field.name === "live_blur_brightness"));
});

test("the blurred backdrop follows the camera's blur brightness", () => {
  const elements = new Map();
  const makeElement = () => ({
    src: "",
    classList: { add() {}, remove() {} },
    removeAttribute(name) { if (name === "src") this.src = ""; },
    replaceChildren() {},
    appendChild(element) { elements.set(element.id, element); },
    remove() { elements.delete(this.id); },
  });
  for (const id of ["a", "b", "blur-a", "blur-b", "captions", "stage"]) {
    elements.set(id, makeElement());
  }
  context.document = { createElement: makeElement };
  context.Image = class {};
  const properties = {};
  const card = Object.create(Card.prototype);
  card.style = { setProperty: (name, value) => { properties[name] = value; } };
  card._config = { entity: "camera.test", fit: "auto", transition: "none" };
  card.shadowRoot = { getElementById: id => elements.get(id) };
  card._hiddenRevision = 0;
  card._loadGeneration = 0;
  card._lastFrameId = 40;
  card._lastEntityPicture = "/camera.jpg?frame=40";
  card._displayedPhotoIds = ["on-screen"];
  card._showing = "a";
  card._holdSwapsUntil = 0;
  card._hass = { states: { "camera.test": { attributes: {
    frame_id: 40, hidden_revision: 0, displayed_photo_ids: ["on-screen"],
    entity_picture: "/camera.jpg?frame=40", fill_mode: "blur", blur_brightness: 60,
  } } } };
  card._maybeSwap();
  assert.equal(properties["--album-slideshow-blur-brightness"], "0.6");
});

test("the video sound button takes a corner without a caption or the toolbar", () => {
  const corner = vm.runInContext("soundButtonCorner", context);
  assert.equal(corner(["top-left", "top-right", "bottom-right"], "top-right"), "bottom-left");
  assert.equal(corner(["top-left", "bottom-left"], "top-right"), "bottom-right");
  assert.equal(corner(["bottom-left"], null), "top-left");
  assert.equal(corner(["top-left", "top-right", "bottom-left", "bottom-right"], null), "top-left");
});

function registrationFixture() {
  const timers = [];
  const registry = () => {
    const defined = new Map();
    return {
      get: name => defined.get(name),
      define(name, constructor) {
        if (defined.has(name)) throw new Error(`${name} is already defined`);
        defined.set(name, constructor);
      },
    };
  };
  const win = new EventTarget();
  const doc = new EventTarget();
  const warnings = [];
  const swap = () => {
    win.customElements = registry();
    win.HTMLElement = class {};
  };
  swap();
  const saved = ["window", "document", "setTimeout", "requestAnimationFrame", "console"]
    .map(name => [name, context[name]]);
  Object.assign(context, {
    window: win,
    document: doc,
    setTimeout: (callback, delay) => timers.push({ callback, delay }),
    requestAnimationFrame: undefined,
    console: { ...console, warn: (...args) => warnings.push(args.join(" ")) },
  });
  const runUntil = limit => {
    for (const timer of timers.filter(entry => !entry.done && entry.delay <= limit)) {
      timer.done = true;
      timer.callback();
    }
  };
  vm.runInContext("defineAlbumSlideshowCards(); scheduleAlbumSlideshowRegistration();", context);
  return { win, doc, warnings, swap, runUntil, restore: () => Object.assign(context, Object.fromEntries(saved)) };
}

test("the card registers again when a slow page swaps the element registry late", () => {
  const fixture = registrationFixture();
  try {
    fixture.runUntil(2000);
    fixture.swap();
    assert.equal(fixture.win.customElements.get("album-slideshow-card"), undefined);
    fixture.runUntil(4000);
    const CardClass = fixture.win.customElements.get("album-slideshow-card");
    assert.equal(Object.getPrototypeOf(CardClass), fixture.win.HTMLElement);
    assert.ok(fixture.win.customElements.get("album-slideshow-card-editor"));
    fixture.runUntil(60000);
    assert.deepEqual(fixture.warnings, []);

    fixture.swap();
    fixture.win.dispatchEvent(new Event("location-changed"));
    assert.ok(fixture.win.customElements.get("album-slideshow-card"));
    fixture.swap();
    fixture.doc.dispatchEvent(new Event("visibilitychange"));
    assert.ok(fixture.win.customElements.get("album-slideshow-card"));
  } finally {
    fixture.restore();
  }
});

test("a card that still can't register after a minute logs one warning", () => {
  const fixture = registrationFixture();
  try {
    fixture.win.customElements = { get: () => undefined, define() { throw new Error("rejected"); } };
    fixture.runUntil(60000);
    fixture.win.dispatchEvent(new Event("location-changed"));
    assert.equal(fixture.warnings.length, 1);
  } finally {
    fixture.restore();
  }
});

// -- captions: a steady live layer and cross-faded photo captions -----------

function clockCaptionCard() {
  return captionCard({ captions: [
    { style: "big_clock", weather_entity: "weather.home" },
    { show: ["date", "location"], position: "bottom-right", date_format: "year" },
  ] }, {
    locale: { language: "en-US" }, config: { time_zone: "UTC" },
    states: { "weather.home": { state: "sunny", attributes: { temperature: 20 } } },
    formatEntityState: () => "Sunny", formatEntityAttributeValue: () => "20 °C",
  });
}

const slideCaption = (location, year = "2024") => ({ caption_frames: [{ location, captured_at: `${year}-06-01T12:00:00Z` }] });
const visibleLines = box => box.children.filter(line => !line.classList.contains("cap-ph")).map(line => line.textContent);

test("live captions stay in place and never fade when the slide changes", () => withFakeDocument(() => {
  const timers = useFakeTimers();
  try {
    const { card, container } = clockCaptionCard();
    card._renderCaptions(slideCaption("Paris"), false);
    const live = container.children[0];
    const [clockLine, todayRow] = captionBoxes(live)[0].children;
    const weatherIcon = todayRow.children[1].children[0];
    assert.equal(weatherIcon.localName, "img");
    card._renderCaptions(slideCaption("Rome"), true);
    assert.equal(container.children[0], live);
    const [clockAfter, todayAfter] = captionBoxes(live)[0].children;
    assert.equal(clockAfter, clockLine);
    assert.equal(todayAfter.children[1].children[0], weatherIcon);
    assert.ok(!live.classList.contains("cap-enter") && !live.classList.contains("cap-exit"));
    assert.equal(live.style.opacity, undefined);
    assert.ok(!clockLine.classList.contains("cap-ph"));
    // The live layer only holds the photo's text, hidden, to keep the layout.
    const placeholder = captionBoxes(live)[1].children.find(line => line.textContent === "Rome");
    assert.ok(placeholder.classList.contains("cap-ph"));
  } finally {
    timers.restore();
  }
}));

test("the clock updates its text in place", () => withFakeDocument(() => {
  const { card, container } = clockCaptionCard();
  card._formatCurrentTime = () => "10:45";
  card._renderCaptions(slideCaption("Paris"), false);
  const clockLine = captionBoxes(container.children[0])[0].children[0];
  assert.equal(clockLine.textContent, "10:45");
  card._formatCurrentTime = () => "10:46";
  card._renderCaptions(card._captionData, false);
  assert.equal(captionBoxes(container.children[0])[0].children[0], clockLine);
  assert.equal(clockLine.textContent, "10:46");
  assert.equal(container.children.length, 2);
}));

test("photo captions cross-fade, keeping the old text until the new text is in", () => withFakeDocument(() => {
  const timers = useFakeTimers();
  try {
    const { card, container } = clockCaptionCard();
    card._renderCaptions(slideCaption("Paris", "2020"), false);
    const first = container.children[1];
    card._renderCaptions(slideCaption("Rome", "2021"), true);
    assert.equal(container.children.length, 3);
    const [, old, next] = container.children;
    assert.equal(old, first);
    assert.ok(old.classList.contains("cap-exit"));
    assert.ok(!next.classList.contains("cap-enter"));
    assert.equal(JSON.stringify(visibleLines(captionBoxes(old)[1])), '["2020","Paris"]');
    assert.equal(JSON.stringify(visibleLines(captionBoxes(next)[1])), '["2021","Rome"]');
    // The photo layer holds the clock hidden; only the live layer shows it.
    assert.ok(captionBoxes(next)[0].children[0].classList.contains("cap-ph"));
    old.dispatch("transitionend", { propertyName: "opacity" });
    assert.equal(container.children.length, 2);
    assert.equal(container.children[1], next);
    card._renderCaptions(slideCaption("Oslo", "2022"), true);
    timers.runAll();
    assert.equal(container.children.length, 2);
    assert.equal(JSON.stringify(visibleLines(captionBoxes(container.children[1])[1])), '["2022","Oslo"]');
  } finally {
    timers.restore();
  }
}));

test("photo captions that stay the same don't fade", () => withFakeDocument(() => {
  const { card, container } = clockCaptionCard();
  card._renderCaptions(slideCaption("Paris"), false);
  const photo = container.children[1];
  card._renderCaptions(slideCaption("Paris"), true);
  assert.equal(container.children.length, 2);
  assert.equal(container.children[1], photo);
}));

test("a quick run of slides keeps only the latest caption fade", () => withFakeDocument(() => {
  const timers = useFakeTimers();
  try {
    const { card, container } = clockCaptionCard();
    card._renderCaptions(slideCaption("Paris"), false);
    card._renderCaptions(slideCaption("Rome"), true);
    card._renderCaptions(slideCaption("Oslo"), true);
    assert.equal(container.children.length, 3);
    assert.equal(JSON.stringify(visibleLines(captionBoxes(container.children[1])[1])), '["2024","Rome"]');
  } finally {
    timers.restore();
  }
}));

// -- the image swap ----------------------------------------------------------

function swapFixture({ transition = "fade" } = {}) {
  const elements = new Map();
  for (const id of ["a", "b", "blur-a", "blur-b", "captions", "stage"]) {
    const element = new FakeElement(["captions", "stage"].includes(id) ? "div" : "img");
    element.id = id;
    elements.set(id, element);
  }
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", transition, duration: 600, captions: [] };
  card.shadowRoot = { getElementById: id => elements.get(id) ?? null, querySelectorAll: () => [] };
  card._showing = "a";
  card._loadGeneration = 1;
  const a = elements.get("a");
  a.src = "/old.jpg";
  a.classList.add(`t-${transition}`, "show");
  return { card, a, b: elements.get("b"), blurA: elements.get("blur-a"), blurB: elements.get("blur-b") };
}

test("fade brings the new photo in over the old one, which holds until the new one is in", () => {
  const timers = useFakeTimers();
  try {
    const { card, a, b } = swapFixture();
    card._performSwap("/new.jpg", "cover", false, null, false);
    assert.equal(b.src, "/new.jpg");
    assert.ok(b.classList.contains("show") && b.classList.contains("t-fade"));
    assert.ok(a.classList.contains("exit") && a.classList.contains("hold"));
    assert.equal(card._showing, "b");
    // The timer is only a fallback, well past the transition itself.
    assert.ok([...timers.timers.values()][0].delay >= 1200);
    b.dispatch("transitionend", { propertyName: "opacity" });
    assert.ok(!a.classList.contains("exit") && !a.classList.contains("hold"));
    assert.equal(timers.timers.size, 0);
    assert.equal(b.style.willChange, "");
  } finally {
    timers.restore();
  }
});

test("the new photo is layered above the held old one", () => {
  const css = Card.prototype._transitionStyles.call({});
  assert.match(css, /\.layer\.exit\.hold \{ opacity: 1; transition: none; \}/);
  assert.match(css, /\.layer:not\(\.show\):not\(\.exit\), \.layer\.snap \{ transition: none; \}/);
  assert.match(source, /\.layer\.show \{ opacity: 1; z-index: 3; \}/);
  assert.match(source, /\.layer \{[^}]*z-index: 2;/);
  assert.match(source, /\.blur-bg\.show \{ opacity: 1; z-index: 1; \}/);
  assert.doesNotMatch(source, /will-change: opacity, transform, clip-path/);
});

test("the big clock lines up with the text beside it", () => {
  // Roboto's default digits are all one width, which leaves a gap before a 1.
  assert.match(source, /\.cap-clock \{[^}]*font-variant-numeric: proportional-nums;/);
  assert.match(source, /\.cap-align-left \.cap-clock \{ margin-left: -0\.025em; \}/);
});

test("a contained photo of another shape keeps the plain cross-fade", () => {
  const timers = useFakeTimers();
  try {
    for (const [width, height, held] of [[1600, 1000, true], [1000, 1600, false]]) {
      const { card, a, b } = swapFixture();
      Object.assign(a, { naturalWidth: 1600, naturalHeight: 1000 });
      Object.assign(b, { naturalWidth: width, naturalHeight: height });
      card._performSwap("/new.jpg", "contain", false, null, false);
      assert.ok(a.classList.contains("exit"));
      assert.equal(a.classList.contains("hold"), held);
    }
  } finally {
    timers.restore();
  }
});

test("slides move both photos and the blurred backdrop holds under the new one", () => {
  const timers = useFakeTimers();
  try {
    const { card, a, blurA, blurB } = swapFixture({ transition: "slide-left" });
    card._blurShowing = true;
    blurA.classList.add("show");
    card._performSwap("/new.jpg", "cover", true, null, false);
    assert.ok(a.classList.contains("exit") && !a.classList.contains("hold"));
    assert.equal(a.style.willChange, "transform");
    assert.ok(blurB.classList.contains("show"));
    assert.ok(blurA.classList.contains("hold") && !blurA.classList.contains("show"));
    timers.runAll();
    assert.ok(!blurA.classList.contains("hold"));
    assert.ok(!a.classList.contains("exit"));
  } finally {
    timers.restore();
  }
});

test("a new photo first finishes a transition that is still running", () => {
  const timers = useFakeTimers();
  try {
    const { card, a, b } = swapFixture();
    card._performSwap("/second.jpg", "cover", false, null, false);
    card._performSwap("/third.jpg", "cover", false, null, false);
    assert.equal(a.src, "/third.jpg");
    assert.ok(a.classList.contains("show") && !a.classList.contains("hold"));
    assert.ok(b.classList.contains("exit") && b.classList.contains("hold"));
  } finally {
    timers.restore();
  }
});

test("the transition waits for the photo to decode, and a stale decode is dropped", async () => {
  const timers = useFakeTimers();
  const flush = () => new Promise(resolve => setImmediate(resolve));
  try {
    let finishDecode;
    const { card, a, b } = swapFixture();
    b.decode = () => new Promise(resolve => { finishDecode = resolve; });
    card._performSwap("/new.jpg", "cover", false, null, false);
    assert.equal(b.src, "/new.jpg");
    assert.ok(!b.classList.contains("show") && !a.classList.contains("exit"));
    finishDecode();
    await flush();
    assert.ok(b.classList.contains("show") && a.classList.contains("exit"));

    const stale = swapFixture();
    stale.b.decode = () => new Promise(resolve => { finishDecode = resolve; });
    stale.card._performSwap("/late.jpg", "cover", false, null, false);
    stale.card._loadGeneration += 1;
    finishDecode();
    await flush();
    assert.ok(!stale.b.classList.contains("show"));
    assert.ok(stale.a.classList.contains("show") && !stale.a.classList.contains("exit"));
    assert.equal(stale.card._showing, "a");

    const failed = swapFixture();
    failed.b.decode = () => Promise.reject(new Error("decode failed"));
    failed.card._performSwap("/broken.jpg", "cover", false, null, false);
    await flush();
    assert.ok(failed.b.classList.contains("show"));
  } finally {
    timers.restore();
  }
});

// -- caption styles ------------------------------------------------------------

test("caption styles arrange the clock, today's date and the weather", () => {
  const card = Object.create(Card.prototype);
  const parts = ["location", "current_time", "current_date", "weather", "date"].map(field => ({
    field, kind: ["current_time", "current_date", "weather"].includes(field) ? "live" : "photo", content: field,
  }));
  const shape = rows => JSON.stringify(rows.map(row =>
    `${row.key}|${row.className}|${row.parts.map(part => `${part.field}${part.className ? `.${part.className}` : ""}`).join("+")}`));
  assert.equal(shape(card._captionRows(parts, { style: "big_clock" })), JSON.stringify([
    "location||location", "clock||current_time.cap-clock", "today|cap-row|current_date+weather", "date||date"]));
  assert.equal(shape(card._captionRows(parts, { style: "big_clock_side" })), JSON.stringify([
    "location||location", "current_date||current_date",
    "clock|cap-row cap-clock-row|current_time.cap-clock+weather.cap-clock-weather", "date||date"]));
  assert.equal(shape(card._captionRows(parts, { style: "inline" })), JSON.stringify([
    "inline|cap-row cap-inline|location+current_time+current_date+weather+date"]));
  assert.equal(shape(card._captionRows(parts, {})), JSON.stringify(parts.map(part => `${part.field}||${part.field}`)));
});

test("clock styles show the time without AM/PM, a short date and a weather icon", () => {
  const card = Object.create(Card.prototype);
  card._hass = {
    locale: { language: "en-US" }, config: { time_zone: "UTC" },
    states: {
      "weather.home": { state: "sunny", attributes: { temperature: 71.6 } },
      "sensor.outdoor": { state: "21.6", attributes: { unit_of_measurement: "°C" } },
    },
    formatEntityState: () => "Sunny", formatEntityAttributeValue: () => "71.6 °F",
  };
  const now = new Date("2026-08-07T22:45:00Z");
  for (const style of ["big_clock", "big_clock_side"]) {
    // The style sets the content and size, whatever else is configured.
    const cap = card._normalizeCaption({ show: ["location"], style, weather_entity: "weather.home", font_size: "36px", font_weight: "bold" });
    assert.equal(JSON.stringify(cap.show), '["current_date","current_time","weather"]');
    const [today, time, weather] = card._captionLines({}, cap, now);
    assert.equal(time, "10:45");
    assert.equal(today, "Fri, Aug 7");
    assert.equal(weather.icon, "yr/clearsky_day");
    assert.equal(weather.text, "72°");
    assert.equal(cap.font_size, "max(10px, 4cqmin)");
    assert.equal(cap.font_weight, "bold");
  }
  assert.equal(card._normalizeCaption({ style: "big_clock" }).font_weight, "light");
  assert.equal(card._normalizeCaption({ style: "big_clock_side", font_weight: "heavy" }).font_weight, "normal");
  const large = card._normalizeCaption({ style: "big_clock", size: "large", current_date_format: "weekday", date_format: "year" });
  assert.equal(large.font_size, "max(10px, 5.2cqmin)");
  assert.equal(large.current_date_format, "weekday");
  assert.equal(card._normalizeCaption({ style: "big_clock", date_format: "year" }).current_date_format, "weekday_short");
  assert.equal(card._weatherCaption({ weather_entity: "sensor.outdoor" }, true), "22°");
  const stacked = card._normalizeCaption({ show: ["current_time", "current_date"], size: "large" });
  assert.match(card._captionLines({}, stacked, now)[0], /^10:45\sPM$/);
  assert.equal(stacked.current_date_format, "medium");
  assert.equal(stacked.font_size, "14px");
  assert.equal(card._normalizeCaption({ show: ["date"], style: "portal" }).style, "stacked");
});

test("clock styles render their rows with the style's classes", () => withFakeDocument(() => {
  const { card, container } = clockCaptionCard();
  card.setConfig({ entity: "camera.test", captions: [
    { style: "big_clock_side", weather_entity: "weather.home", position: "bottom-left" },
    { show: ["location", "date"], style: "inline", position: "bottom-right", date_format: "relative" },
  ] });
  card._renderCaptions(slideCaption("Lake Tahoe"), false);
  const [clockBox, photoBox] = captionBoxes(container.children[0]);
  assert.ok(clockBox.classList.contains("cap-style-big_clock_side"));
  // A soft shade behind the clock, only in the layer that never fades. It is
  // drawn on the layer, since a region is too short for it and would cut it off.
  const [live, photo] = container.children;
  assert.match(live.style.backgroundImage, /^radial-gradient\(ellipse 80cqmin 52cqmin at 0% 100%,/);
  assert.equal(photo.style.backgroundImage, "");
  assert.ok([...live.children, ...photo.children].every(region => !region.style.backgroundImage));
  const [today, clockRow] = clockBox.children;
  assert.ok(today.textContent.length > 0 && !today.classList.contains("cap-row"));
  assert.ok(clockRow.classList.contains("cap-clock-row"));
  assert.equal(JSON.stringify(clockRow.children.map(part => part.className)), '["cap-part cap-clock","cap-part cap-clock-weather cap-with-icon"]');
  assert.ok(photoBox.classList.contains("cap-align-right"));
  const inline = captionBoxes(container.children[1])[1].children[0];
  assert.ok(inline.classList.contains("cap-inline"));
  assert.equal(inline.children[0].textContent, "Lake Tahoe");
  // The weight sets the clock; the date and weather follow, never lighter than normal.
  assert.equal(clockRow.children[0].style.fontWeight, "400");
  assert.equal(clockBox.style.fontWeight, 400);
  for (const [style, weight, clockWeight, textWeight] of [
    ["big_clock", undefined, "300", 400], ["big_clock", "bold", "700", 700], ["big_clock_side", "light", "300", 400],
  ]) {
    card.setConfig({ entity: "camera.test", captions: [{ style, font_weight: weight, weather_entity: "weather.home" }] });
    card._renderCaptions(slideCaption("Lake Tahoe"), false);
    const box = captionBoxes(container.children[0])[0];
    const clock = box.descendants().find(element => element.classList.contains("cap-clock"));
    assert.equal(clock.style.fontWeight, clockWeight);
    assert.equal(box.style.fontWeight, textWeight);
  }
}));

test("the caption editor offers styles and keeps each style's defaults", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", caption: { show: ["date", "location"], font_size: "18px", per_image: false } });
  const field = editor._captionSchema().find(item => item.name === "caption_style");
  assert.equal(JSON.stringify(field.selector.select.options.map(option => option.value)), '["stacked","inline","big_clock","big_clock_side"]');
  assert.equal(editor._computeLabel({ name: "caption_style" }), "Style");
  let saved;
  editor.dispatchEvent = event => { saved = event.detail.config; };
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_style: "big_clock" } } });
  // The style sets the content and size, so those settings are dropped.
  assert.equal(JSON.stringify(saved.caption), '{"show":["current_date","current_time","weather"],"style":"big_clock"}');
  assert.equal(editor._captionData(saved.caption).caption_current_date_format, "weekday_short");
  assert.equal(editor._captionData(saved.caption).caption_font_weight, "light");
  let names = editor._captionSchema(saved.caption).map(item => item.name);
  assert.equal(JSON.stringify(names), JSON.stringify(["caption_enabled", "caption_position", "caption_style",
    "caption_weather_entity", "caption_size", "caption_font_weight", "caption_current_date_format",
    "caption_time_format", "caption_time_seconds", "caption_color", "caption_shadow"]));
  assert.equal(editor._captionSchema(saved.caption).find(item => item.name === "caption_weather_entity").required, undefined);
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_weather_entity: "weather.home", caption_size: "large" } } });
  assert.equal(saved.caption.weather_entity, "weather.home");
  assert.equal(saved.caption.size, "large");
  names = editor._captionSchema(saved.caption).map(item => item.name);
  assert.ok(names.includes("caption_weather_icons") && !names.includes("caption_weather_display"));
  // Each clock style has its own default weight; a chosen weight carries over.
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_style: "big_clock_side" } } });
  assert.equal(saved.caption.font_weight, undefined);
  assert.equal(editor._captionData(saved.caption).caption_font_weight, "normal");
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_font_weight: "bold" } } });
  assert.equal(saved.caption.font_weight, "bold");
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_style: "big_clock" } } });
  assert.equal(saved.caption.font_weight, "bold");
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_font_weight: "light" } } });
  assert.equal(saved.caption.font_weight, undefined);
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_current_date_format: "medium" } } });
  assert.equal(saved.caption.current_date_format, "medium");
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_current_date_format: "weekday_short" } } });
  assert.equal(saved.caption.current_date_format, undefined);
  editor._captionChanged(0, { stopPropagation() {}, detail: { value: { caption_style: "stacked" } } });
  assert.equal(saved.caption.style, undefined);
  assert.equal(saved.caption.size, undefined);
  assert.equal(saved.caption.current_date_format, undefined);
  assert.equal(JSON.stringify(saved.caption.show), '["current_date","current_time","weather"]');
});

test("the caption list hides the content picker for clock styles", () => {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  const editor = new Editor();
  editor.setConfig({ entity: "camera.test", captions: [
    { style: "big_clock_side", weather_entity: "weather.home" },
    { show: ["date"], position: "bottom-right" },
  ] });
  const items = [0, 1].map(() => {
    const nodes = { ".caption-title": {}, ".caption-meta": {}, summary: { setAttribute() {} },
      ".caption-controls": {}, ".caption-options": {}, ".caption-content-selector": {} };
    return { nodes, classList: { toggle() {} }, querySelector: selector => nodes[selector] };
  });
  editor.shadowRoot = { querySelector: () => ({ children: items }) };
  const pickers = [];
  editor._updateCaptionContentPicker = (_content, index) => pickers.push(index);
  editor._renderCaptionEditors();
  const [clock, photo] = items.map(item => item.nodes);
  assert.equal(clock[".caption-meta"].textContent, "Big clock with weather, date above");
  assert.equal(clock[".caption-content-selector"].hidden, true);
  assert.equal(JSON.stringify(clock[".caption-controls"].schema.map(item => item.name)),
    '["caption_enabled","caption_position","caption_style"]');
  assert.equal(clock[".caption-options"].schema[0].name, "caption_weather_entity");
  assert.equal(photo[".caption-content-selector"].hidden, false);
  assert.equal(photo[".caption-options"].schema[0].name, "caption_date_format");
  assert.equal(JSON.stringify(pickers), "[1]");
});

// -- screen-sized frames -------------------------------------------------------

test("frames are requested at the card's size, rounded up to a step", () => {
  const card = Object.create(Card.prototype);
  card._config = { entity: "camera.test", fit: "contain" };
  card._displayedPhotoIds = [];
  card._hiddenRevision = 0;
  card._hass = { states: { "camera.test": { attributes: {
    frame_id: 3, hidden_revision: 0, displayed_photo_ids: ["p"], entity_picture: "/api/camera_proxy/camera.test?token=t&frame=3",
  } } } };
  const loads = [];
  card._loadAndSwap = url => loads.push(url);
  card._maybeSwap();
  assert.equal(loads[0], "/api/camera_proxy/camera.test?token=t&frame=3");
  context.devicePixelRatio = 1.25;
  try {
    Object.assign(card, { clientWidth: 1024, clientHeight: 640, _lastFrameId: null });
    card._maybeSwap();
    assert.equal(loads[1], "/api/camera_proxy/camera.test?token=t&frame=3&width=1280&height=800");
    card._displayedPhotoIds = ["p"];
    card._checkImageSize();
    assert.equal(loads.length, 2);
    Object.assign(card, { clientWidth: 1600, clientHeight: 1000 });
    card._checkImageSize();
    assert.equal(loads[2], "/api/camera_proxy/camera.test?token=t&frame=3&width=2560&height=1600");
    // A smaller card keeps the sharper photo it already has.
    Object.assign(card, { clientWidth: 800, clientHeight: 500 });
    card._checkImageSize();
    assert.equal(loads.length, 3);
  } finally {
    delete context.devicePixelRatio;
  }
});

// -- languages ---------------------------------------------------------------

const translationsDir = path.join(__dirname, "../custom_components/album_slideshow/www/translations");
const languages = fs.readdirSync(translationsDir).map(name => name.replace(".json", ""));
const readLanguage = language => JSON.parse(fs.readFileSync(path.join(translationsDir, `${language}.json`), "utf8"));
const flush = () => new Promise(resolve => setImmediate(resolve));

function newEditor() {
  const Editor = vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", context);
  return new Editor();
}

/** Run with one language loaded, as if its file had been fetched. */
function withLanguage(language, run) {
  context.testTable = readLanguage(language);
  vm.runInContext(`translations.set("${language}", testTable)`, context);
  try {
    return run({ locale: { language } });
  } finally {
    vm.runInContext("translations.clear()", context);
  }
}

/** Every English text the card and its editor can show. */
function cardTexts() {
  const texts = new Set();
  for (const [, text] of source.matchAll(/(?:this\._t|localize)\((?:this\._hass, )?"([^"]+)"/g)) texts.add(text);
  for (const [, name] of source.matchAll(/^const (\w+_OPTIONS) = \[/gm)) {
    for (const option of vm.runInContext(name, context)) texts.add(option.label).add(option.key || option.label);
  }
  const editor = newEditor();
  editor._t = text => { texts.add(text); return text; };
  const names = new Set([...source.matchAll(/\bname: "(\w+)"/g)].map(match => match[1]));
  for (const name of vm.runInContext("LIVE_FIELDS", context)) names.add(`live_${name}`);
  for (const name of names) {
    editor._computeLabel({ name });
    editor._computeHelper({ name });
  }
  // Names, and labels that are the same in every language.
  for (const name of ["Home Assistant", "ISO", "Meteocons", "Yr"]) texts.delete(name);
  return texts;
}

test("each language file translates everything the card can show", () => {
  assert.deepEqual(languages.sort(), [...vm.runInContext("TRANSLATED_LANGUAGES", context)].sort());
  const texts = [...cardTexts(),
    "Waiting for first frame...", "Preparing next photo...", "No matching photos", "All photos hidden",
    "Camera not ready", "Failed to load slide", "Resume slideshow", "Pause slideshow", "Undo hide", "Close",
    "Original video", "Transcoded video", "Video", "Mute video", "Unmute video"];
  assert.ok(texts.length > 180);
  const placeholders = text => (text.match(/\{\w+\}/g) || []).sort().join();
  const english = Object.keys(readLanguage("de")).sort();
  for (const language of languages) {
    const table = readLanguage(language);
    assert.deepEqual(texts.filter(text => !table[text]), [], language);
    assert.deepEqual(Object.keys(table).sort(), english, language);
    for (const [text, translated] of Object.entries(table)) assert.equal(placeholders(translated), placeholders(text), `${language}: ${text}`);
  }
});

test("each language file covers the integration's setting options", () => {
  const constants = fs.readFileSync(path.join(__dirname, "../custom_components/album_slideshow/const.py"), "utf8");
  const values = [...constants.matchAll(/^(?:ORIENTATION_MISMATCH|ORDER|DATE_FILTER|MISSING_DATE|PAIR_PARTNER)_\w+ = "(\w+)"/gm)].map(match => match[1]);
  assert.ok(values.length >= 20);
  const humanize = vm.runInContext("humanizeOption", context);
  const german = readLanguage("de");
  assert.deepEqual(values.map(value => humanize(value)).filter(label => !german[label]), []);
});

test("the language follows the user's Home Assistant setting, then the browser", () => {
  const language = hass => { context.hassUnderTest = hass; return vm.runInContext("cardLanguage(hassUnderTest)", context); };
  assert.equal(language({ locale: { language: "es-419" }, language: "de" }), "es");
  assert.equal(language({ language: "de" }), "de");
  assert.equal(language({ locale: { language: "iw" } }), "he");
  for (const [locale, expected] of [["zh-Hans", "zh-Hans"], ["zh-CN", "zh-Hans"], ["zh", "zh-Hans"], ["zh-Hant", "zh-Hant"],
    ["zh-TW", "zh-Hant"], ["zh-HK", "zh-Hant"], ["pt", "pt"], ["pt-PT", "pt"], ["pt-BR", "pt-BR"], ["pt_br", "pt-BR"]]) {
    assert.equal(language({ locale: { language: locale } }), expected);
  }
  context.navigator = { language: "sv-SE" };
  try {
    assert.equal(language(undefined), "sv");
  } finally {
    delete context.navigator;
  }
  assert.equal(language(undefined), "en");
});

test("text without a translation shows in English", () => withLanguage("de", hass => {
  context.hassUnderTest = hass;
  assert.equal(vm.runInContext('localize(hassUnderTest, "Cancel")', context), "Abbrechen");
  assert.equal(vm.runInContext('localize(hassUnderTest, "Brand new text")', context), "Brand new text");
  assert.equal(vm.runInContext('localize({ locale: { language: "ja" } }, "Cancel")', context), "Cancel");
  assert.equal(vm.runInContext('localize(hassUnderTest, "Restore {name}", { name: "$& {count}.jpg" })', context), "$& {count}.jpg wiederherstellen");
}));

test("a language is fetched once, retried on failure, and applied when it arrives", async () => {
  const timers = useFakeTimers();
  const requests = [];
  context.fetch = async url => {
    requests.push(url);
    return requests.length === 1 ? { ok: false } : { ok: true, json: async () => ({ Cancel: "Annulla" }) };
  };
  try {
    const applied = [];
    const first = {};
    const second = {};
    context.follow = (owner, language) => {
      context.followOwner = owner;
      context.followApply = () => applied.push([owner, language]);
      vm.runInContext(`followLanguage(followOwner, { locale: { language: "${language}" } }, followApply)`, context);
    };
    context.follow(first, "it");
    context.follow(second, "it");
    context.follow(first, "it");
    await flush();
    assert.equal(requests.length, 1);
    assert.deepEqual(applied, []);
    timers.runAll();
    await flush();
    assert.deepEqual(applied, [[first, "it"], [second, "it"]]);
    assert.match(requests[1], /^\/album_slideshow_static\/translations\/it\.json\?v=\d/);
    // English needs no file; switching back to it still redraws.
    context.follow({}, "en");
    context.follow(first, "en");
    await flush();
    assert.equal(requests.length, 2);
    assert.deepEqual(applied[2], [first, "en"]);
  } finally {
    timers.restore();
    delete context.fetch;
    delete context.follow;
    vm.runInContext("translations.clear(); translationLoads.clear()", context);
  }
});

test("the editor shows options, help and date examples in the user's language", () => withLanguage("de", hass => {
  const editor = newEditor();
  editor._hass = { ...hass, states: { "select.order": { state: "random", attributes: { options: ["random", "newest_taken", "future_option"] } } } };
  editor.setConfig({ entity: "camera.test", caption: { show: ["date", "current_time"] } });
  const field = name => editor._captionSchema().find(item => item.name === name).selector.select.options;
  assert.equal(editor._schema()[1].title, "Darstellung");
  assert.equal(editor._computeLabel({ name: "caption_position" }), "Position");
  assert.equal(editor._computeHelper({ name: "caption_size" }), "Richtet sich nach der Größe der Karte.");
  assert.equal(field("caption_position").find(option => option.value === "top-left").label, "Oben links");
  assert.equal(field("caption_date_format").find(option => option.value === "full").label, "Vollständig (16. August 2014)");
  assert.equal(JSON.stringify(editor._liveSelectOptions("select.order").map(option => option.label)),
    '["Zufällig","Zuletzt aufgenommen","Future Option"]');
}));

test("the same English word can have a different translation in each list", () => withLanguage("sv", hass => {
  const editor = newEditor();
  editor._hass = hass;
  const medium = name => vm.runInContext(name, context).find(option => option.value === "medium");
  assert.equal(editor._optionLabel(medium("CAPTION_SIZE_OPTIONS")), "Medelstor");
  assert.equal(editor._optionLabel(medium("CAPTION_WEIGHT_OPTIONS")), "Medium");
  assert.equal(editor._optionLabel(medium("CAPTION_DATE_FORMAT_OPTIONS")), "Medellångt");
  editor._hass = { locale: { language: "en" } };
  assert.equal(editor._optionLabel(medium("CAPTION_WEIGHT_OPTIONS")), "Medium");
}));

test("English date examples read as before", () => {
  const editor = newEditor();
  editor._hass = { locale: { language: "en" } };
  assert.equal(JSON.stringify(editor._dateFormatOptions().map(option => option.label)), JSON.stringify([
    "Medium (Aug 16, 2014)", "Full (August 16, 2014)", "Month & year (August 2014)", "Year (2014)",
    "Numeric (8/16/2014)", "Weekday (Saturday, August 16, 2014)", "Short weekday (Sat, Aug 16)",
    "Relative (3 years ago)", "Date + relative (16 August 2014 - 3 years ago)",
  ]));
});

test("custom date formats use the month form that follows a day", () => {
  const card = Object.create(Card.prototype);
  const date = "2014-08-16T12:00:00Z";
  card._hass = { locale: { language: "pl" } };
  assert.equal(card._formatDate(date, "D MMMM YYYY", "UTC"), "16 sierpnia 2014");
  assert.equal(card._formatDate(date, "MMMM YYYY", "UTC"), "sierpień 2014");
  card._hass = { locale: { language: "en" } };
  assert.equal(card._formatDate(date, "D MMMM YYYY", "UTC"), "16 August 2014");
  // Languages that write the month as a number after a day keep its name.
  card._hass = { locale: { language: "ja" } };
  assert.equal(card._formatDate(date, "D MMMM", "UTC"), "16 8月");
});

test("captions translate the video version and mark right-to-left languages", () => withFakeDocument(() => {
  const frame = { video_version: "transcoded", video_bitrate_mbps: 3.1 };
  const boxFor = hass => {
    const { card, container } = captionCard({ caption: { show: ["video_version"] } }, hass);
    card._renderCaptions({ caption_frames: [frame] }, false);
    return captionBoxes(container.children[1])[0];
  };
  withLanguage("de", hass => {
    const box = boxFor(hass);
    assert.equal(box.textContent, "Transkodiertes Video · 3,1 Mbps");
    assert.equal(box.classList.contains("cap-rtl"), false);
  });
  withLanguage("he", hass => {
    const box = boxFor(hass);
    assert.match(box.textContent, /^סרטון מקודד מחדש · /);
    assert.equal(box.classList.contains("cap-rtl"), true);
  });
}));

test("a weather icon leads its temperature in right-to-left captions", () => withFakeDocument(() => {
  const partsFor = (language, style) => {
    const { card, container } = captionCard({ caption: {
      style, show: ["weather", "current_time"], weather_entity: "weather.home", weather_display: "icon_temperature",
    } }, {
      locale: { language },
      states: { "weather.home": { entity_id: "weather.home", state: "sunny", attributes: { temperature: -5 } } },
      formatEntityState: () => "sunny",
      formatEntityAttributeValue: () => "-5 °C",
    });
    card._renderCaptions({ caption_frames: [{}] }, false);
    const elements = captionBoxes(container.children[0])[0].descendants();
    return {
      withIcon: elements.filter(element => element.classList.contains("cap-with-icon")),
      withoutIcon: elements.filter(element => /^\d+:\d\d/.test(element.textContent)),
    };
  };
  for (const [style, temperature] of [["stacked", "-5 °C"], ["big_clock", "-5°"], ["big_clock_side", "-5°"]]) {
    const hebrew = partsFor("he", style);
    assert.equal(hebrew.withIcon.length, 1, style);
    // The minus sign stays in front of the number. Hebrew formatting adds a direction mark to it.
    assert.equal(hebrew.withIcon[0].textContent.replace("\u200e", ""), `\u2068${temperature}\u2069`);
    assert.ok(hebrew.withoutIcon.every(element => !element.classList.contains("cap-with-icon")));
    assert.equal(partsFor("en", style).withIcon[0].textContent, temperature);
  }
  assert.match(source, /\.cap-rtl \.cap-with-icon \{ direction: rtl;/);
}));

// -- hass.states is only read by ID --------------------------------------------

/** States that can be read by ID; listing them throws and is recorded, in
 * case the error is caught along the way. */
function unlistableStates(states, listings) {
  return new Proxy(states, { ownKeys() {
    listings.push(new Error("hass.states was listed").stack);
    throw new Error("hass.states was listed");
  } });
}

/** A fake element that finds any child asked for, so a whole card can run. */
class FakeHost extends FakeElement {
  constructor(tag) {
    super(tag);
    this.found = new Map();
    this.plays = 0;
    this.style.setProperty = () => {};
  }
  querySelector(selector) {
    if (!this.found.has(selector)) this.found.set(selector, new FakeHost());
    return this.found.get(selector);
  }
  getElementById(id) { return this.querySelector(`#${id}`); }
  querySelectorAll(selector) {
    return selector === ".control-group" ? [this.querySelector("nav"), this.querySelector("visibility")] : [];
  }
  attachShadow() { this.shadowRoot = new FakeHost(); return this.shadowRoot; }
  getAttribute(name) { return this[name] || null; }
  setAttribute(name, value) { this[name] = value; }
  removeAttribute(name) { delete this[name]; }
  play() { this.plays += 1; return Promise.resolve(); }
  pause() {}
  load() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
  dispatchEvent(event) { this.lastEvent = event; }
}

test("a card on a dashboard never lists hass.states", async () => {
  const names = ["document", "Image", "ResizeObserver", "Event", "FakeHost"];
  const previous = Object.fromEntries(names.map(name => [name, context[name]]));
  const timers = useFakeTimers();
  const images = [];
  Object.assign(context, {
    document: {
      visibilityState: "visible",
      createElement: tag => new FakeHost(tag), createTextNode: data => new FakeText(data),
      addEventListener() {}, removeEventListener() {},
    },
    Image: class { constructor() { images.push(this); } },
    ResizeObserver: class { observe() {} disconnect() {} },
    Event,
    FakeHost,
  });
  try {
    const listings = [];
    const calls = [];
    const states = {
      "weather.home": { state: "sunny", attributes: { temperature: 71.6 } },
      "sun.sun": { state: "above_horizon", attributes: {} },
      "light.kitchen": { state: "off", attributes: {} },
    };
    const CardClass = vm.runInContext("createAlbumSlideshowCardClass(FakeHost)", context);
    const card = new CardClass();
    card.setConfig({
      entity: "camera.album", tap_action: "more-info", photo_controls: "always", video_audio: "muted",
      captions: [
        { style: "big_clock", weather_entity: "weather.home" },
        { show: ["location", "weather"], position: "bottom-right", weather_entity: "weather.home", weather_display: "icon_temperature" },
      ],
    });
    const update = changes => {
      Object.assign(states, changes);
      card.hass = {
        locale: { language: "en" }, config: { time_zone: "UTC" },
        states: unlistableStates({ ...states }, listings),
        formatEntityState: state => state.state,
        formatEntityAttributeValue: state => `${state.attributes.temperature} °F`,
        callWS: async message => {
          calls.push(message.service || message.type);
          if (message.type === "config/entity_registry/list") {
            return [{ config_entry_id: "album", unique_id: "album_paused", entity_id: "switch.album_paused" }];
          }
          return { response: { total: 1, photos: [{ photo_id: "h", name: "Hidden", in_album: true }] } };
        },
      };
      images.splice(0).forEach(image => image.onload());
    };
    const camera = (frame, attributes = {}) => ({ "camera.album": { entity_id: "camera.album", state: "idle", attributes: {
      entry_id: "album", frame_id: frame, entity_picture: `/camera.jpg?frame=${frame}`, displayed_photo_ids: [`photo-${frame}`],
      hidden_revision: 0, hidden_photo_count: 1, undo_hide_available: true, previous_frames_cached: 1, media_count: 9,
      fill_mode: "blur", blur_brightness: 60, paused: false, pause_when_unwatched: true,
      caption_frames: [{ location: `Place ${frame}` }], ...attributes,
    } } });
    const root = card.shadowRoot;
    const captions = () => root.getElementById("captions").textContent;
    const video = root.getElementById("video");
    const controls = root.getElementById("photo-controls");
    const press = async id => { controls.shadowRoot.getElementById(id).dispatch("click"); await flush(); };

    card.isConnected = true;
    card.connectedCallback();
    update({});
    assert.equal(root.getElementById("placeholder").textContent, "Entity not found: camera.album");

    // Photos, with the clock and weather captions.
    update(camera(1));
    update(camera(2));
    assert.match(captions(), /Place 2/);
    assert.match(captions(), /72°/);
    update({ "light.kitchen": { state: "on", attributes: {} } });
    update({ "weather.home": { state: "partlycloudy", attributes: { temperature: 65 } } });
    assert.match(captions(), /65°/);
    update({ "sun.sun": { state: "below_horizon", attributes: {} } });
    timers.runAll();

    // Videos and Live Photos, playing and paused.
    const clip = { media_kind: "video", video_url: "/clip.mp4" };
    update(camera(3, clip));
    assert.equal(video.src, "/clip.mp4");
    assert.equal(video.plays, 1);
    update(camera(3, { ...clip, paused: true }));
    update(camera(3, clip));
    assert.equal(video.plays, 2);
    root.getElementById("sound").dispatch("click", { stopPropagation() {} });
    update(camera(4, { media_kind: "live_photo", video_url: "/motion.mp4" }));
    assert.equal(video.src, "/motion.mp4");

    // The photo controls.
    for (const id of ["next", "previous", "pause", "hide", "undo", "manage"]) await press(id);
    for (const service of ["next_slide", "previous_slide", "turn_on", "hide_photo", "undo_hide", "list_hidden_photos"]) {
      assert.ok(calls.includes(service), service);
    }
    assert.ok(calls.includes("album_slideshow/viewer_heartbeat"));

    // Hidden, empty, reloading and missing cameras, then back again.
    update(camera(5, { hidden_revision: 1 }));
    update(camera(5, { hidden_revision: 1, displayed_photo_ids: [], empty_reason: "all_hidden" }));
    assert.equal(root.getElementById("placeholder").textContent, "All photos hidden");
    update({ "camera.album": { entity_id: "camera.album", state: "unavailable", attributes: {} } });
    delete states["camera.album"];
    update({});
    assert.equal(root.getElementById("placeholder").textContent, "Entity not found: camera.album");
    update(camera(6, { hidden_revision: 1 }));
    assert.match(captions(), /Place 6/);

    // A tap, a slide held back by it, and leaving and reopening the view.
    root.querySelector("ha-card").dispatch("click");
    assert.equal(card.lastEvent.type, "hass-more-info");
    update(camera(7, { hidden_revision: 1 }));
    timers.runAll();
    card.isConnected = false;
    card.disconnectedCallback();
    card.isConnected = true;
    card.connectedCallback();
    update(camera(8, { hidden_revision: 1 }));

    assert.deepEqual(listings, []);
  } finally {
    timers.restore();
    Object.assign(context, previous);
  }
});

test("the card picker and editor find cameras without listing hass.states", () => {
  const listings = [];
  const slideshow = id => ({ entity_id: id, state: "idle", attributes: { frame_id: 1 } });
  const states = {
    "camera.door": { entity_id: "camera.door", state: "idle", attributes: {} },
    "camera.first": slideshow("camera.first"),
    "camera.second": slideshow("camera.second"),
  };
  const entities = {
    "camera.door": { platform: "generic" },
    "sensor.first_photos": { platform: "album_slideshow" },
    "camera.removed": { platform: "album_slideshow" },
    "camera.first": { platform: "album_slideshow" },
  };
  const hass = { entities, states: unlistableStates(states, listings) };
  assert.equal(Card.getStubConfig(hass).entity, "camera.first");
  const editor = newEditor();
  assert.equal(editor._countSlideshowCameras(), 0);
  editor._hass = hass;
  assert.equal(editor._countSlideshowCameras(), 1);
  // A camera added while the editor is open is noticed.
  editor._hass = { ...hass, entities: { ...entities, "camera.second": { platform: "album_slideshow" } } };
  assert.equal(editor._countSlideshowCameras(), 2);
  assert.deepEqual(listings, []);

  // Without an entity registry, the states are all there is.
  assert.equal(Card.getStubConfig({ states }).entity, "camera.first");
  editor._hass = { states };
  assert.equal(editor._countSlideshowCameras(), 2);
  assert.equal(Card.getStubConfig(undefined).entity, "");
});

test("the card works on older tablets without Object.hasOwn", () => {
  const old = vm.createContext({ console, setInterval: () => 0, clearInterval: () => {} });
  vm.runInContext("delete Object.hasOwn;", old);
  vm.runInContext(source.slice(0, source.indexOf("\ndefineAlbumSlideshowCards();")), old);
  assert.equal(vm.runInContext('localize(null, "Hidden photos ({count})", { count: 2 })', old), "Hidden photos (2)");
  assert.equal(vm.runInContext('localize(null, "{toString}")', old), "{toString}");
  const OldCard = vm.runInContext("createAlbumSlideshowCardClass(class {})", old);
  const card = Object.create(OldCard.prototype);
  card.setConfig({ entity: "camera.test", captions: [{ show: ["date"] }, { style: "big_clock", size: "large" }] });
  assert.equal(card._config.captions.length, 2);
  assert.equal(card._config.captions[1].font_size, "max(10px, 5.2cqmin)");
  const editor = new (vm.runInContext("createAlbumSlideshowCardEditorClass(class { attachShadow() {} })", old))();
  assert.equal(editor._captionData({ style: "big_clock", size: "large" }).caption_size, "large");
  assert.doesNotMatch(source, /Object\.hasOwn\(|structuredClone\(|\.replaceAll\(|\.at\(-?\d/);
});
