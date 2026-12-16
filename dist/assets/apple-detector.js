/* Apple detection uses the bundled COCO-SSD model and TensorFlow.js runtime.
   COCO-SSD source at https://github.com/tensorflow/tfjs-models/tree/master/coco-ssd
   TensorFlow.js source at https://github.com/tensorflow/tfjs */

/* After AppleDetector.load(), call detect(video) or detectPhoto(decodedImage).
   Both return {score, bbox} in source pixels for a detected apple, or null. */
(() => {
  "use strict";

  const assetRoot = new URL("./apple-vision/", document.currentScript.src);
  const threshold = 0.55;
  let ready;

  function appendScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.async = true;
      script.crossOrigin = "anonymous";
      function fail() {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        reject(new Error("The recognition library could not be downloaded."));
      }
      const timer = setTimeout(fail, 18000);
      script.onerror = fail;
      script.onload = () => {
        clearTimeout(timer);
        resolve();
      };
      document.head.append(script);
    });
  }

  async function loadLibrary(globalName, file) {
    if (window[globalName]) return;
    await appendScript(new URL(file, assetRoot).href);
    if (!window[globalName]) {
      throw new Error("The recognition library did not initialize.");
    }
  }

  function loadWeights() {
    return new Promise((resolve, reject) => {
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        reject(new Error("Apple recognition took too long to load."));
      }, 75000);
      const modelUrl = new URL("model/model.json", assetRoot).href;
      window.cocoSsd.load({ base: "lite_mobilenet_v2", modelUrl }).then(model => {
        clearTimeout(timer);
        if (expired) model.dispose();
        else resolve(model);
      }, error => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  async function createDetector() {
    await loadLibrary("tf", "tf.min.js");
    await window.tf.ready();
    await loadLibrary("cocoSsd", "coco-ssd.min.js");
    const model = await loadWeights();
    const crop = document.createElement("canvas");
    crop.width = crop.height = 320;
    const context = crop.getContext("2d");

    async function findApple(input) {
      const predictions = await model.detect(input, 20, threshold);
      return predictions.find(item => item.class === "apple" && item.score >= threshold);
    }

    function mapBox(fruit, left, top, scaleX, scaleY) {
      const [x, y, width, height] = fruit.bbox;
      return {
        score: fruit.score,
        bbox: [left + x * scaleX, top + y * scaleY, width * scaleX, height * scaleY]
      };
    }

    async function findInCenter(source, width, height) {
      if (!context) return null;
      // The square crop preserves the fruit's shape when the model resizes its input.
      const side = Math.min(width, height) * 0.92;
      const left = (width - side) / 2;
      const top = (height - side) / 2;
      context.drawImage(source, left, top, side, side, 0, 0, crop.width, crop.height);
      const fruit = await findApple(crop);
      return fruit ? mapBox(fruit, left, top, side / crop.width, side / crop.height) : null;
    }

    return {
      async detect(video) {
        if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
        const centered = await findInCenter(video, video.videoWidth, video.videoHeight);
        if (centered) return centered;
        const fruit = await findApple(video);
        return fruit ? {score: fruit.score, bbox: fruit.bbox} : null;
      },

      async detectPhoto(image) {
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        if (!width || !height) throw new Error("The photo could not be decoded.");
        const scale = Math.min(1, 768 / Math.max(width, height));
        const frame = document.createElement("canvas");
        frame.width = Math.max(1, Math.round(width * scale));
        frame.height = Math.max(1, Math.round(height * scale));
        const frameContext = frame.getContext("2d");
        if (!frameContext) throw new Error("The photo could not be processed.");
        frameContext.drawImage(image, 0, 0, frame.width, frame.height);
        const fruit = await findApple(frame);
        if (fruit) return mapBox(fruit, 0, 0, width / frame.width, height / frame.height);
        return findInCenter(image, width, height);
      }
    };
  }

  window.AppleDetector = Object.freeze({
    load() {
      if (!ready) {
        ready = createDetector().catch(error => {
          ready = undefined;
          throw error;
        });
      }
      return ready;
    }
  });
})();
