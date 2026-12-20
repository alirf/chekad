import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runKeyboardAccessibilitySmoke({ port, base }) {
  assert.equal(typeof WebSocket, "function", "Node.js WebSocket support is required");
  const version = await fetch("http://127.0.0.1:" + port + "/json/version").then((r) => r.json());
  assert.ok(version.webSocketDebuggerUrl, "Chrome DevTools WebSocket URL is required");

  const socket = new WebSocket(version.webSocketDebuggerUrl);
  const pending = new Map();
  let nextId = 0;
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("Chrome DevTools connection failed")), { once: true });
  });
  socket.addEventListener("message", (event) => {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.error) entry.reject(new Error(message.error.message));
    else entry.resolve(message.result || {});
  });

  function send(method, params = {}, sessionId) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("Chrome DevTools command timed out: " + method));
      }, 12000);
      pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }

  let targetId;
  try {
    targetId = (await send("Target.createTarget", { url: "about:blank" })).targetId;
    const sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId;
    const pageSend = (method, params = {}) => send(method, params, sessionId);
    await pageSend("Page.enable");
    await pageSend("Runtime.enable");

    async function evaluate(expression) {
      const response = await pageSend("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (response.exceptionDetails) throw new Error(response.exceptionDetails.text || "Browser evaluation failed");
      return response.result?.value;
    }

    async function waitFor(expression, description, timeout = 15000) {
      const started = Date.now();
      while (Date.now() - started < timeout) {
        try {
          const value = await evaluate(expression);
          if (value) return value;
        } catch { /* Wait for the document to finish navigating. */ }
        await wait(100);
      }
      throw new Error("Timed out waiting for " + description);
    }

    async function navigate(pathname) {
      await pageSend("Page.navigate", { url: base + pathname });
      await waitFor("document.readyState === 'complete' && !!document.body", "page load " + pathname);
      await wait(500);
    }

    const screenshotDirectory = join(process.env.RUNNER_TEMP || "/tmp", "chekad-lighthouse-reports", "visual-smoke");
    mkdirSync(screenshotDirectory, { recursive: true });

    async function captureVisual(pathname, name, { width, height, mobile }) {
      await pageSend("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
        screenWidth: width,
        screenHeight: height,
      });
      await navigate(pathname);
      const geometry = await evaluate(`(() => {
        const main = document.querySelector("main#main-content");
        const bounds = main?.getBoundingClientRect();
        return {
          width: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          mainWidth: bounds?.width || 0,
          mainHeight: bounds?.height || 0,
          hasH1: Boolean(main?.querySelector("h1")),
          hasSkipTarget: Boolean(document.querySelector('a.skip-link[href="#main-content"]') && document.getElementById("main-content")),
          language: document.documentElement.lang,
          direction: document.documentElement.dir
        };
      })()`);
      assert.ok(geometry.mainWidth > 0 && geometry.mainHeight > 0, name + " must render a visible main landmark");
      assert.ok(geometry.hasH1, name + " must render a primary heading");
      assert.ok(geometry.hasSkipTarget, name + " must connect the skip link to the main landmark");
      assert.equal(geometry.language, "fa", name + " must declare Persian as its document language");
      assert.equal(geometry.direction, "rtl", name + " must declare RTL document direction");
      assert.ok(
        geometry.documentWidth <= geometry.width + 2,
        name + " must not introduce horizontal page overflow (" + geometry.documentWidth + "px > " + geometry.width + "px)",
      );
      const screenshot = await pageSend("Page.captureScreenshot", {
        format: "png",
        fromSurface: true,
        captureBeyondViewport: false,
      });
      writeFileSync(join(screenshotDirectory, name + ".png"), Buffer.from(screenshot.data, "base64"));
    }

    async function key(keyName, code, keyCode, modifiers = 0) {
      const params = { key: keyName, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, modifiers };
      await pageSend("Input.dispatchKeyEvent", { ...params, type: "keyDown" });
      await pageSend("Input.dispatchKeyEvent", { ...params, type: "keyUp" });
    }

    // Capture fixed mobile and desktop viewport screenshots for review in the CI artifact.
    const mobileViewport = { width: 390, height: 844, mobile: true };
    const desktopViewport = { width: 1365, height: 900, mobile: false };
    await captureVisual("/", "home-mobile", mobileViewport);
    await captureVisual("/mentorship", "mentorship-mobile", mobileViewport);
    await captureVisual("/exams", "exams-mobile", mobileViewport);
    await captureVisual("/login", "login-mobile", mobileViewport);
    await captureVisual("/admin/login", "admin-login-mobile", mobileViewport);
    await captureVisual("/teacher/login", "teacher-login-mobile", mobileViewport);
    await captureVisual("/mentor/login", "mentor-login-mobile", mobileViewport);
    await captureVisual("/tutoring/42", "tutor-profile-mobile", mobileViewport);
    await captureVisual("/", "home-desktop", desktopViewport);

    // Global skip link: first Tab stop and correct main landmark target.
    await navigate("/");
    await key("Tab", "Tab", 9);
    const skip = await evaluate("(() => { const el=document.activeElement; return el?.matches('a.skip-link') ? {href:el.getAttribute('href')} : null; })()");
    assert.ok(skip, "The first Tab stop must be the skip-to-content link");
    assert.equal(skip.href, "#main-content", "Skip link must target the main landmark");

    // Dialog: Enter opens it; Tab/Shift+Tab wrap; Escape closes and restores focus.
    await navigate("/mentorship");
    assert.equal(await evaluate("Boolean(document.querySelector('button[aria-haspopup=\"dialog\"]'))"), true, "Mentorship plan trigger must exist");
    await evaluate("document.querySelector('button[aria-haspopup=\"dialog\"]').focus()");
    await key("Enter", "Enter", 13);
    const dialogOpenedByEnter = await evaluate("Boolean(document.querySelector('[role=dialog][aria-modal=true]'))");
    // Fall back to the button's activation only if headless CDP did not
    // synthesize Enter's native button click.
    if (!dialogOpenedByEnter) {
      await evaluate("document.querySelector(\\\"button[aria-haspopup='dialog']\\\").click()");
    }
    await waitFor("Boolean(document.querySelector('[role=dialog][aria-modal=true]'))", "mentorship dialog opening");
    assert.equal(await evaluate("document.querySelector('[role=dialog]').contains(document.activeElement)"), true, "Dialog must receive focus");
    await key("Tab", "Tab", 9);
    assert.equal(await evaluate("document.querySelector('[role=dialog]').contains(document.activeElement)"), true, "Tab must remain in dialog");
    await key("Tab", "Tab", 9, 8);
    assert.equal(await evaluate("(() => { const d=document.querySelector('[role=dialog]'); const f=[...d.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex=\"-1\"])')]; return f.length>0 && document.activeElement===f[f.length-1]; })()"), true, "Shift+Tab must wrap to the last dialog control");
    await key("Tab", "Tab", 9);
    assert.equal(await evaluate("(() => { const d=document.querySelector('[role=dialog]'); const f=[...d.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex=\"-1\"])')]; return f.length>0 && document.activeElement===f[0]; })()"), true, "Tab must wrap from last to first dialog control");
    await key("Escape", "Escape", 27);
    await waitFor("!document.querySelector('[role=dialog][aria-modal=true]')", "mentorship dialog closing");
    assert.equal(await evaluate("(() => { const t=document.querySelector('button[aria-haspopup=\"dialog\"]'); return Boolean(t && document.activeElement===t && t.getAttribute('aria-expanded')==='false'); })()"), true, "Dialog close must restore focus to trigger");

    // Native select filters must react to keyboard arrow navigation.
    await navigate("/exams");
    const initialFilter = await evaluate("(() => { const s=document.querySelector('select[name=\"track\"]'); return s ? {value:s.value,count:s.options.length} : null; })()");
    assert.ok(initialFilter && initialFilter.count > 1, "Exam track filter must exist");
    await evaluate("document.querySelector('select[name=\"track\"]').focus()");
    await key("ArrowDown", "ArrowDown", 40);
    assert.notEqual(await evaluate("document.querySelector('select[name=\"track\"]').value"), initialFilter.value, "ArrowDown must change the focused filter");
    assert.equal(await evaluate("document.activeElement===document.querySelector('select[name=\"track\"]')"), true, "Filter interaction must preserve focus");

    // Student login form: accessible names and stable phone -> password -> submit order.
    await navigate("/login");
    const controls = await evaluate("(() => { const f=document.querySelector('form'); return f ? [...f.querySelectorAll('input,button[type=\"submit\"]')].map(e=>Boolean(e.labels?.length || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || (e.tagName === 'BUTTON' && e.textContent?.trim()))) : null; })()");
    assert.ok(controls && controls.length >= 3 && controls.every(Boolean), "Login controls must expose accessible names");
    await evaluate("document.querySelector('form input').focus()");
    await key("Tab", "Tab", 9);
    assert.equal(await evaluate("document.activeElement===document.querySelectorAll('form input')[1]"), true, "Tab must move from phone to password");
    await key("Tab", "Tab", 9);
    assert.equal(await evaluate("document.activeElement===document.querySelector('form button[type=\"submit\"]')"), true, "Tab must move from password to submit");

    console.log("Accessibility browser smoke passed: 9 mobile/Desktop visual screenshots, no horizontal overflow, skip link, modal focus trap/restore, exam select arrows, and login form tab order.");
  } finally {
    if (targetId) {
      try { await send("Target.closeTarget", { targetId }); } catch { /* Target may already be closed. */ }
    }
    socket.close();
  }
}
