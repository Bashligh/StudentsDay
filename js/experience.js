(function () {
  "use strict";

  var scenes = {
    boot: document.getElementById("scene-boot"),
    errors: document.getElementById("scene-errors"),
    recovery: document.getElementById("scene-recovery"),
    final: document.getElementById("scene-final")
  };

  var errorWindows = Array.prototype.slice.call(document.querySelectorAll("#windows > .win"));
  var warningLayer = document.getElementById("warning-layer");
  var retryButton = document.getElementById("retry");
  var recoveryLog = Array.prototype.slice.call(document.querySelectorAll("#recovery-log li"));
  var recoveryStatus = document.getElementById("recovery-status");
  var recoveryTitle = document.getElementById("rec-title");
  var progress = document.getElementById("progress");
  var progressFill = document.getElementById("progress-fill");
  var progressPct = document.getElementById("progress-pct");
  var greetingTitle = document.getElementById("greet-title");

  var form = document.getElementById("message-form");
  var textarea = document.getElementById("message");
  var sendButton = document.getElementById("send");
  var sendLabel = document.getElementById("send-label");
  var feedback = document.getElementById("msg-feedback");
  var donePanel = document.getElementById("msg-done");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var compactDesktop = window.matchMedia("(max-width: 767px), (max-height: 620px)");

  var timers = new Set();
  var currentScene = "boot";
  var visibleWindows = 0;
  var warningShown = false;
  var sending = false;
  var activeRequest = null;

  // Google Forms: public form endpoint and the single answer field ID,
  // read from the form's own FB_PUBLIC_LOAD_DATA_ payload.
  var FORM_ENDPOINT =
    "https://docs.google.com/forms/d/e/1FAIpQLSdSjuiQp6pq9E9hAZxvMmDIJ0kj_GytR0EkqmaWS5AAR69z6A/formResponse";
  var FORM_ENTRY = "entry.1784753926";

  var RECOVERY_DURATION = 6200;
  var RECOVERY_STEPS = 20;
  var LOG_THRESHOLDS = [8, 24, 40, 56, 72, 88];

  function later(fn, delay) {
    var id = window.setTimeout(function () {
      timers.delete(id);
      fn();
    }, delay);
    timers.add(id);
    return id;
  }

  function clearTimers() {
    timers.forEach(function (id) {
      window.clearTimeout(id);
    });
    timers.clear();
  }

  function showScene(name) {
    Object.keys(scenes).forEach(function (key) {
      var el = scenes[key];
      var active = key === name;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
    });
    document.body.setAttribute("data-scene", name);
    currentScene = name;
  }

  function startBoot() {
    var delay = reduceMotion.matches ? 1100 : 3050;
    later(function () {
      scenes.boot.classList.add("is-leaving");
      later(function () {
        showScene("errors");
        startErrors();
      }, reduceMotion.matches ? 0 : 190);
    }, delay);
  }

  function syncStackedWindows() {
    if (compactDesktop.matches) {
      errorWindows.forEach(function (win, index) {
        var shouldRetire = index < visibleWindows - 4;
        win.classList.toggle("is-retired", shouldRetire);
      });
    } else {
      errorWindows.forEach(function (win) {
        win.classList.remove("is-retired");
      });
    }
  }

  function startErrors() {
    if (reduceMotion.matches) {
      errorWindows.forEach(function (win) {
        win.classList.add("is-visible");
      });
      visibleWindows = errorWindows.length;
      syncStackedWindows();
      later(showWarning, 700);
      return;
    }

    errorWindows.forEach(function (win, index) {
      later(function () {
        if (currentScene !== "errors") return;
        win.classList.add("is-visible");
        visibleWindows = index + 1;
        if (compactDesktop.matches && index >= 4) {
          errorWindows[index - 4].classList.add("is-retired");
        }
        if (index === errorWindows.length - 1) {
          later(showWarning, 950);
        }
      }, 140 + index * 780);
    });
  }

  function showWarning() {
    if (warningShown || currentScene !== "errors") return;
    warningShown = true;
    warningLayer.hidden = false;
    later(function () {
      retryButton.focus({ preventScroll: true });
    }, reduceMotion.matches ? 40 : 240);
  }

  retryButton.addEventListener("click", function () {
    if (currentScene !== "errors") return;
    retryButton.disabled = true;
    clearTimers();
    scenes.errors.classList.add("is-leaving");
    later(function () {
      warningLayer.hidden = true;
      scenes.errors.classList.remove("is-leaving");
      showScene("recovery");
      startRecovery();
      later(function () {
        recoveryTitle.focus({ preventScroll: true });
      }, reduceMotion.matches ? 0 : 90);
    }, reduceMotion.matches ? 0 : 200);
  });

  function setProgress(value) {
    progressFill.style.transform = "scaleX(" + value / 100 + ")";
    progressPct.textContent = value + "%";
    progress.setAttribute("aria-valuenow", String(value));
  }

  function resetRecovery() {
    setProgress(0);
    recoveryLog.forEach(function (line) {
      line.classList.remove("on");
    });
    recoveryStatus.textContent = "";
  }

  function startRecovery() {
    resetRecovery();

    if (reduceMotion.matches) {
      setProgress(100);
      recoveryLog.forEach(function (line) {
        line.classList.add("on");
      });
      recoveryStatus.textContent = "بازیابی کامل شد.";
      later(finishRecovery, 2200);
      return;
    }

    for (var step = 1; step <= RECOVERY_STEPS; step += 1) {
      later(makeProgressStep(step), Math.round((RECOVERY_DURATION * step) / RECOVERY_STEPS));
    }
  }

  function makeProgressStep(step) {
    return function () {
      if (currentScene !== "recovery") return;
      var value = Math.round((step / RECOVERY_STEPS) * 100);
      setProgress(value);

      recoveryLog.forEach(function (line, index) {
        if (value >= LOG_THRESHOLDS[index] && !line.classList.contains("on")) {
          line.classList.add("on");
          recoveryStatus.textContent = line.textContent;
        }
      });

      if (step === RECOVERY_STEPS) {
        later(finishRecovery, 700);
      }
    };
  }

  function finishRecovery() {
    if (currentScene !== "recovery") return;
    clearTimers();
    scenes.recovery.classList.add("is-leaving");
    later(function () {
      scenes.recovery.classList.remove("is-leaving");
      showScene("final");
      window.scrollTo(0, 0);
      later(function () {
        greetingTitle.focus({ preventScroll: true });
      }, reduceMotion.matches ? 0 : 70);
    }, reduceMotion.matches ? 0 : 190);
  }

  function showFeedback(text) {
    feedback.textContent = text;
    feedback.hidden = false;
  }

  textarea.addEventListener("input", function () {
    if (!feedback.hidden) feedback.hidden = true;
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (sending) return;

    var message = textarea.value.trim();
    if (!message) {
      showFeedback("هنوز چیزی ننوشتی؛ یه خط هم کافیه.");
      textarea.focus();
      return;
    }

    sending = true;
    sendButton.disabled = true;
    sendLabel.textContent = "در حال ارسال...";
    feedback.hidden = true;

    activeRequest = new AbortController();
    var requestTimeout = window.setTimeout(function () {
      if (activeRequest) activeRequest.abort();
    }, 15000);

    var body = new URLSearchParams();
    body.set(FORM_ENTRY, message);
    body.set("fvv", "1");
    body.set("pageHistory", "0");

    // Google's response is opaque to a cross-origin form post, so success is
    // inferred from a completed request. Network failures still fall back to
    // the direct form link instead of claiming delivery.
    fetch(FORM_ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      body: body,
      signal: activeRequest.signal
    })
      .then(function () {
        form.hidden = true;
        donePanel.hidden = false;
        donePanel.focus({ preventScroll: true });
        donePanel.scrollIntoView({
          block: "nearest",
          behavior: reduceMotion.matches ? "auto" : "smooth"
        });
      })
      .catch(function () {
        showFeedback("ارسال انجام نشد. اینترنت را چک کن یا از لینک فرم در تب جدید استفاده کن.");
        sendButton.disabled = false;
        sendLabel.textContent = "ارسال پیام";
      })
      .finally(function () {
        window.clearTimeout(requestTimeout);
        activeRequest = null;
        sending = false;
      });
  });

  function handleStackChange() {
    syncStackedWindows();
  }

  if (compactDesktop.addEventListener) {
    compactDesktop.addEventListener("change", handleStackChange);
  } else if (compactDesktop.addListener) {
    compactDesktop.addListener(handleStackChange);
  }

  window.addEventListener("pagehide", function (event) {
    if (event.persisted) return;
    clearTimers();
    if (activeRequest) activeRequest.abort();
    if (compactDesktop.removeEventListener) {
      compactDesktop.removeEventListener("change", handleStackChange);
    } else if (compactDesktop.removeListener) {
      compactDesktop.removeListener(handleStackChange);
    }
  });

  startBoot();
})();
