// 물건 인식(COCO-SSD)을 화면과 분리된 일꾼(Web Worker)에서 돌립니다. 준비·계산 중에도 화면이 멈추지 않게 하기 위함
let model = null;
const ready = (async () => {
  importScripts('/vendor/tf.min.js', '/vendor/coco-ssd.min.js');
  await tf.setBackend('webgl'); await tf.ready();
  if (tf.getBackend() !== 'webgl') throw new Error('webgl 없음');
  model = await cocoSsd.load({ modelUrl: '/vendor/cocossd/model.json' });
  await model.detect(new ImageData(640, 360), 1);   // 첫 계산 준비를 미리 끝냄
})();
ready.then(() => postMessage({ ready: true }), e => postMessage({ fail: String((e && e.message) || e) }));
onmessage = async e => {
  const { id, image } = e.data;
  try { await ready; postMessage({ id, objs: await model.detect(image, 12) }); }
  catch (err) { postMessage({ id, error: String((err && err.message) || err) }); }
};
