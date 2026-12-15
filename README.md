# Project King — Christmas Gift Exchange

Bella Li · Introduction to Machine Learning for the Arts

Choose Mori, Lumen, or Elio and show an apple to the camera or upload an apple photo. The character sends you a letter, and you can write back in English or Chinese.

[Play the live project](https://project-king-christmas-gift-exchange.gl3034.chatgpt.site/)

## Run locally

From the repository root, run:

```sh
python3 -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000/). Allow camera access or use the photo upload.

## Code

- `dist/index.html` starts the browser app.
- `dist/assets/apple-detector.js` loads the bundled [COCO-SSD model](https://github.com/tensorflow/tfjs-models/tree/master/coco-ssd) with [TensorFlow.js](https://www.tensorflow.org/js) to detect apples.
- `dist/assets/letters/reply.js` uses two logistic regression classifiers to identify the topic of a message and rank prepared replies for the selected character.
- `training/` holds the bilingual examples, training script, and regression checks.

The app runs in the browser. Camera frames and letters are processed locally. See [the training notes](training/README.md) for how the classifiers work and how to rebuild them.

## Train and check

With Node.js 24, run:

```sh
node training/train.mjs
node training/check.mjs
```
