(() => {
  "use strict";

  const characters = {
    mori: {
      name: "Mori", salutation: "Hey,", closing: "With warmth,",
      note: "I took your apple to the greenhouse after class. I’d been going over the same page of my training journal for an hour. You reminded me to stop for a while. Thank you. How was your day?"
    },
    lumen: {
      name: "Lumen", salutation: "Hello,", closing: "With my best wishes,",
      note: "Thank you for the apple. I took it with me to the library. I had planned to spend the evening checking tomorrow’s schedule. Instead, I’ve left a little time to hear about your Christmas."
    },
    elio: {
      name: "Elio", salutation: "Hey,", closing: "",
      note: "Got your apple. Perfect timing. I’d been in the repair room so long I forgot dinner. See those lights in the window? Fixed the last one. Merry Christmas."
    }
  };
  const scenes = {
    mori: {
      hello:"You came all this way in the snow? Come warm your hands.",
      wait:"Take your time. I’ll keep your tea warm.",
      thanks:"Thank you. Shall we share it? I saved you the sweeter half.",
      red:"There’s a scarf in here. I knitted it a little long so we can share.",
      white:"I tucked a cinnamon biscuit inside. It’s the last one."
    },
    lumen: {
      hello:"For me? I wasn’t expecting anyone tonight.",
      wait:"It’s quiet here. There’s no rush.",
      thanks:"An apple. You remembered. Thank you.",
      red:"Look at the window. I left a little star in the frost for you.",
      white:"A bookmark, for the page we’ll start together tomorrow."
    },
    elio: {
      hello:"Is that mine? Come on, let me see!",
      wait:"Go on. I’m ready!",
      thanks:"Perfect. I was starving. Thanks!",
      red:"Grab your gloves. First one to the bridge wins.",
      white:"I fixed the lights. Now come outside and count down with me."
    }
  };
  const key = "project-king.apple-mail.v1";
  const mailbox = new Map();
  let selected = "mori";
  let hasChosen = false;
  const exchanges = {mori:[],lumen:[],elio:[]};
  const drafts = {mori:"",lumen:"",elio:""};
  const maxHistory = 20;
  let page = 0;
  let sending = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key)) || {};
    if (Object.hasOwn(characters, saved.selected)) { selected = saved.selected; hasChosen = true; }
    for (const person of Object.keys(characters)) {
      const state = saved.mail?.[person];
      if (state === "sealed" || state === "opened") mailbox.set(person, state);
      if (state === "opened" && Array.isArray(saved.exchanges?.[person])) {
        exchanges[person] = saved.exchanges[person].filter(entry =>
          Array.isArray(entry?.topics) && ["original","body","address","closing","name"].every(k=>typeof entry[k]==="string")
        ).slice(-maxHistory);
      }
    }
  } catch { /* Session storage is optional. */ }

  const byId = id => document.getElementById(id);
  const camera = byId("camera");
  const shutter = byId("camera-button");
  const choosePhoto = byId("choose-photo");
  const filePicker = byId("apple-file");
  const preview = byId("apple-photo-preview");
  const status = byId("camera-status");
  const envelope = byId("mail-envelope");
  const compose = byId("letter-compose");
  const writeBack = byId("letter-compose-toggle");
  const input = byId("letter-input");
  const send = byId("letter-send");
  const message = byId("letter-message");
  const shutterText = shutter.querySelector("span");
  const gift = byId("gift");
  const voice = byId("gift-voice");
  const viewLetter = byId("see-envelope");
  const encounter = byId("encounter");
  const encounterGo = byId("encounter-go");
  const sheet = byId("letter-sheet");
  let scan = null;
  let opening = 0;
  function gentleMotion() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("quiet");
  }


  function save() {
    try {
      sessionStorage.setItem(key, JSON.stringify({selected, mail: Object.fromEntries(mailbox), exchanges}));
    } catch { /* Still usable in this page. */ }
  }

  function renderMail() {
    const person = characters[selected];
    const state = mailbox.get(selected);
    const opened = state === "opened";
    gift.classList.toggle("received", !!state);
    byId("envelope-view").hidden = opened;
    byId("letter-sheet").hidden = !opened;
    envelope.disabled = !state;
    envelope.setAttribute("aria-label", "Open the envelope from " + person.name);
    byId("mail-from").textContent = "From " + person.name;
    byId("mail-caption").textContent = state
      ? "A letter from " + person.name + ". Tap the seal to open it."
      : "Show " + person.name + " an apple to receive this letter.";
    byId("mail-link").hidden = Boolean(state);
    byId("see-envelope").hidden = !state;
    viewLetter.querySelector("span").textContent = opened ? "Read your letter" : "View envelope";
    shutter.hidden = Boolean(state);
    choosePhoto.hidden = Boolean(state);
    byId("next-recipient").hidden = !opened;
    byId("stage-prompt").textContent = state ? "Apple received" : "Show " + person.name + " your apple";
    byId("apple-tip").textContent = state ? "Your Christmas letter is ready." : "Use your camera or choose a photo.";
    byId("letters-title").textContent = opened ? "A letter from " + person.name : "A letter for you";
    voice.textContent = state ? scenes[selected].thanks : scenes[selected].wait;
    if (!scan) status.textContent = state ? "" : "Images stay on your device.";
  }

  function showRecipient() {
    const person = characters[selected];
    clearTimeout(opening);
    opening = 0;
    envelope.classList.remove("unsealing");
    sheet.classList.remove("unfolding");
    gift.classList.remove("celebrate");
    document.querySelectorAll(".character-card").forEach(card => {
      const current = hasChosen && card.dataset.character === selected;
      const name = characters[card.dataset.character].name;
      card.querySelector(".card-action").textContent = mailbox.has(card.dataset.character) ? "Visit " + name : "Choose " + name;
      card.classList.toggle("selected", current);
      card.setAttribute("aria-pressed", String(current));
    });
    byId("gift-copy-name").textContent = person.name;
    byId("gift-portrait").src = byId("letter-portrait").src = "assets/" + selected + ".webp";
    byId("gift-portrait").alt = person.name;
    byId("letter-portrait").alt = person.name;
    byId("letter-portrait-name").textContent = person.name;
    byId("letter-signature").textContent = person.name;
    byId("letter-to").textContent = "To " + person.name;
    input.placeholder = "Write a few words to " + person.name + "…";
    input.value = drafts[selected];
    renderMail();
    displayLetter(exchanges[selected].length);
  }

  function displayLetter(index, reveal=false) {
    const person = characters[selected];
    const history = exchanges[selected];
    page = Math.max(0, Math.min(history.length, index));
    const entry = history[page - 1];
    byId("letter-date").textContent = entry ? "A reply from " + person.name : "A winter letter · December 25";
    byId("letter-salutation").textContent = entry?.address ?? person.salutation;
    byId("letter-closing").textContent = entry?.closing ?? person.closing;
    byId("letter-closing").hidden = !byId("letter-closing").textContent;
    message.textContent = entry?.body ?? person.note;
    for (const id of ["letter-salutation", "letter-message", "letter-closing"]) {
      byId(id).lang = entry?.lang === 1 ? "zh" : "en";
    }
    byId("letter-sent").hidden = !entry;
    byId("letter-sent").open = false;
    byId("letter-original").textContent = entry?.original || "";
    byId("letter-history").hidden = history.length === 0;
    byId("letter-position").textContent = (page+1) + " / " + (history.length+1);
    byId("letter-earlier").disabled = !page;
    byId("letter-later").disabled = page === history.length;
    if (reveal) {
      message.classList.remove("fresh-ink");
      requestAnimationFrame(()=>message.classList.add("fresh-ink"));
      message.focus({preventScroll:true});
      byId("letters").scrollIntoView({block:"start",behavior:"instant"});
    }
  }

  function setCompose(open) {
    compose.hidden = !open;
    writeBack.setAttribute("aria-expanded", String(open));
    writeBack.textContent = open ? "Close Draft" : "Write Back";
    if (open) {
      input.focus({preventScroll:true});
      compose.scrollIntoView({block:"nearest",behavior:"instant"});
    }
  }

  function stopScan(message) {
    const previous = scan;
    scan = null;
    if (previous) {
      clearTimeout(previous.timer);
      previous.stream?.getTracks().forEach(track => track.stop());
      if (previous.photoURL) URL.revokeObjectURL(previous.photoURL);
    }
    camera.pause();
    camera.srcObject = null;
    camera.hidden = true;
    preview.hidden = true;
    preview.removeAttribute("src");
    byId("camera-idle").hidden = false;
    shutterText.textContent = "Turn on camera";
    if (message) status.textContent = message;
  }

  function receive(session) {
    if (scan !== session || selected !== session.person) return;
    stopScan();
    mailbox.set(selected, "sealed");
    save();
    renderMail();
    // Only the two verified paths below call receive. Stay here for the thank-you.
    hasChosen = true;
    gift.classList.add("celebrate");
    const card = document.querySelector('.character-card[data-character="' + selected + '"]');
    card.classList.add("selected");
    card.setAttribute("aria-pressed","true");
    card.querySelector(".card-action").textContent = "Visit " + characters[selected].name;
    viewLetter.focus({preventScroll:true});
    // Keep the character and the button together on a narrow screen.
    const area = gift.querySelector(".exchange");
    const rect = area.getBoundingClientRect();
    const top = gift.getBoundingClientRect().top;
    const navHeight = document.querySelector(".side-nav").offsetHeight;
    const behavior = gentleMotion() ? "instant" : "smooth";
    if (rect.bottom - top <= innerHeight - 8) {
      if (Math.abs(top) > 8) gift.scrollIntoView({block: "start", behavior});
    } else if (rect.top < navHeight || rect.bottom > innerHeight) {
      area.scrollIntoView({block: "center", behavior});
    }
  }

  async function inspectFrame(session) {
    if (scan !== session) return;
    try {
      const time = camera.currentTime;
      if (camera.readyState >= 2 && time !== session.lastFrame) {
        session.lastFrame = time;
        const match = await session.detector.detect(camera);
        if (scan !== session) return;
        session.hits = match ? session.hits + 1 : 0;
        if (session.hits >= 2) {
          receive(session);
          return;
        }
        const hint = match ? "Apple in view. Hold still a moment…"
          : "Hold the whole apple in the middle of the frame.";
        if (status.textContent !== hint) status.textContent = hint;
      }
      session.timer = setTimeout(() => inspectFrame(session), 400);
    } catch {
      if (scan === session) stopScan("Scanning stopped. Turn on the camera to try again.");
    }
  }

  async function startCamera() {
    if (mailbox.has(selected)) return;
    if (scan?.type === "camera") {
      stopScan("Camera off. You can also choose a photo.");
      return;
    }
    stopScan();
    if (!navigator.mediaDevices?.getUserMedia) {
      status.textContent = "Your camera isn’t available here. Try a photo instead.";
      return;
    }
    if (location.hash !== "#gift") location.hash = "gift";
    const session = { type: "camera", person: selected, hits: 0, lastFrame: -1 };
    scan = session;
    shutterText.textContent = "Cancel";
    status.textContent = "Allow camera access to show your apple.";
    let phase = "camera";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: {ideal:"user"}, width:{ideal:640}, height:{ideal:480} }
      });
      if (scan !== session) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      session.stream = stream;
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (scan === session) stopScan("Camera disconnected. Reconnect it and try again.");
      }, {once:true});
      camera.srcObject = stream;
      camera.hidden = false;
      byId("camera-idle").hidden = true;
      await camera.play();
      if (scan !== session) return;
      shutterText.textContent = "Turn off camera";
      phase = "model";
      status.textContent = "Loading apple recognition…";
      session.detector = await window.AppleDetector.load();
      if (scan !== session) return;
      status.textContent = "Ready. Hold an apple up to the camera.";
      inspectFrame(session);
    } catch (error) {
      if (scan !== session) return;
      if (phase === "model") {
        stopScan("Apple recognition couldn’t load. Check your connection and try again.");
      } else if (error.name === "NotAllowedError" || error.name === "SecurityError") {
        stopScan("Camera access is off. Allow access or choose a photo instead.");
      } else if (error.name === "NotFoundError") {
        stopScan("No camera found. You can still choose a photo of your apple.");
      } else {
        stopScan("The camera couldn’t start. Try again or choose a photo.");
      }
    }
  }

  shutter.addEventListener("click", startCamera);
  choosePhoto.addEventListener("click", () => {
    if (mailbox.has(selected)) return;
    if (scan?.type === "camera") stopScan("Choose a photo of your apple.");
    filePicker.click();
  });
  filePicker.addEventListener("cancel", () => {
    if (!scan && !mailbox.has(selected)) status.textContent = "No photo? Hold an apple up to your camera instead.";
  });
  filePicker.addEventListener("change", async () => {
    const file = filePicker.files[0];
    filePicker.value = "";
    if (!file || mailbox.has(selected)) return;
    stopScan();
    if (location.hash !== "#gift") location.hash = "gift";
    const session = { type: "photo", person: selected, photoURL: URL.createObjectURL(file) };
    scan = session;
    status.textContent = "Opening your photo…";
    preview.src = session.photoURL;
    try {
      await preview.decode();
    } catch {
      if (scan === session) stopScan("I couldn’t open that photo. Try a JPG or PNG.");
      return;
    }
    if (scan !== session) return;
    preview.hidden = false;
    byId("camera-idle").hidden = true;
    status.textContent = "Looking for an apple in your photo…";
    try {
      const detector = await window.AppleDetector.load();
      if (scan !== session) return;
      const apple = await detector.detectPhoto(preview);
      if (scan !== session) return;
      if (apple) receive(session);
      else status.textContent = "I couldn’t spot an apple. Try a photo where the whole apple is visible.";
    } catch {
      if (scan === session) stopScan("The photo couldn’t be checked. Please choose it again.");
    }
  });
  function meet(wish) {
    const name = characters[selected].name;
    const state = mailbox.get(selected);
    const line = wish ? scenes[selected][wish] : state
      ? (state === "opened" ? "Shall we read our letters again?" : "There’s an envelope here for you.")
      : scenes[selected].hello;
    byId("encounter-image").src = "assets/" + selected + ".webp";
    byId("encounter-name").textContent = name;
    byId("encounter-line").textContent = "“" + line + "”";
    encounterGo.href = state ? "#letters" : "#gift";
    encounterGo.textContent = state ? (state === "opened" ? "Read your letter" : "View envelope") : "Show him your gift";
    encounterGo.hidden = !!wish;
    encounter.showModal();
  }

  encounterGo.addEventListener("click", () => encounter.close());
  document.querySelectorAll("[data-wish]").forEach(button => {
    button.addEventListener("click", () => meet(button.dataset.wish));
  });
  document.querySelectorAll(".character-card").forEach(card => {
    card.addEventListener("click", () => {
      stopScan();
      drafts[selected] = input.value;
      selected = card.dataset.character;
      hasChosen = true;
      setCompose(false);
      save();
      showRecipient();
      meet();
    });
  });

  envelope.addEventListener("click", () => {
    if (mailbox.get(selected) !== "sealed" || opening) return;
    const who = selected;
    const reveal = () => {
      opening = 0;
      envelope.classList.remove("unsealing");
      if (who !== selected || mailbox.get(who) !== "sealed") return;
      mailbox.set(who, "opened");
      save();
      renderMail();
      sheet.classList.add("unfolding");
      message.focus({preventScroll:true});
      const letters = byId("letters");
      const top = letters.getBoundingClientRect().top;
      if (top < 0 || top > 90) letters.scrollIntoView({block:"start",behavior:"instant"});
    };
    if (gentleMotion()) { reveal(); return; }
    envelope.classList.add("unsealing");
    opening = setTimeout(reveal, 530);
  });

  const keepsake = byId("keepsake");
  const previewBox = byId("card-preview");
  const download = byId("save-card");
  let cardVersion = 0;
  keepsake.addEventListener("close", () => {
    ++cardVersion;
    if (download.hasAttribute("href")) URL.revokeObjectURL(download.href);
    download.removeAttribute("href");
    download.hidden = true;
    previewBox.replaceChildren();
  });
  byId("view-card").addEventListener("click", async () => {
    if (mailbox.get(selected) !== "opened") return;
    const id = selected;
    const token = ++cardVersion;
    previewBox.textContent = "Preparing your Christmas card…";
    keepsake.showModal();
    try {
      const { makeCard } = await import("./keepsake.js");
      const canvas = await makeCard(id);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error();
      if (token !== cardVersion || !keepsake.open) return;
      const picture = new Image();
      picture.alt = "A Christmas card from " + characters[id].name;
      download.href = picture.src = URL.createObjectURL(blob);
      download.download = "Project-King-" + characters[id].name + "-Christmas.png";
      previewBox.replaceChildren(picture);
      download.hidden = false;
    } catch {
      if (token === cardVersion) previewBox.textContent = "The card couldn’t load. Close this window and try again.";
    }
  });

  input.addEventListener("input", () => { drafts[selected] = input.value; });
  writeBack.addEventListener("click", () => {
    if (mailbox.get(selected) === "opened") setCompose(compose.hidden);
  });
  byId("letter-earlier").addEventListener("click", () => displayLetter(page-1,true));
  byId("letter-later").addEventListener("click", () => displayLetter(page+1,true));

  send.addEventListener("click", async () => {
    if (mailbox.get(selected) !== "opened" || sending) return;
    const text = input.value.trim();
    if (!text) { showToast("Please write a few words first."); input.focus(); return; }
    const who = selected;
    sending = true;
    send.disabled = true;
    send.textContent = "Finding a reply…";
    try {
      // Separate from apple detection. Only local model weights are requested.
      const {writeLetter} = await import("./letters/reply.js");
      const history = exchanges[who];
      const reply = writeLetter(who,text,history);
      history.push(reply);
      if (history.length > maxHistory) history.shift();
      if (drafts[who].trim() === text) drafts[who] = "";
      save();
      if (selected !== who) return;
      if (input.value.trim() === text) { input.value = ""; setCompose(false); }
      displayLetter(history.length, location.hash === "#letters" || byId("letter-sheet").getBoundingClientRect().top < window.innerHeight);
    } catch {
      showToast("Your draft is safe. Try again when the page has loaded.");
    } finally {
      send.disabled = false;
      send.textContent = "Read reply";
      sending = false;
    }
  });

  window.addEventListener("hashchange", () => {
    if (encounter.open) encounter.close();
    if (keepsake.open) keepsake.close();
    if (location.hash !== "#gift" && scan) stopScan("Ready when you are.");
  });
  function suspend() { if (scan) stopScan("Ready when you are."); }
  // Release a camera stream if the visitor scrolls to a different chapter.
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && scan?.type === "camera") suspend();
  }).observe(gift);
  document.addEventListener("visibilitychange", () => { if (document.hidden && scan?.type === "camera") suspend(); });
  window.addEventListener("pagehide", suspend);
  showRecipient();
})();
