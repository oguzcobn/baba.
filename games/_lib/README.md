# games/_lib — yerelleştirilmiş oyun kütüphaneleri (BABA 2.0 · Aşama 03)

Bu oyunlar daha önce aşağıdaki kütüphaneleri CDN'den (cdnjs, jsDelivr, unpkg) yüklüyordu; ağ yokken ya da CDN erişilemezken açılmıyorlardı (KNOWN-ISSUES KI-07).
Dosyalar **aynı sürümlerin** npm paketlerinden (`npm pack <paket>@<sürüm>`) değiştirilmeden kopyalandı; lisansları klasörlerinde.
Not: cdnjs'teki `simplex-noise.min.js` yerine aynı sürümün küçültülmemiş `simplex-noise.js` dosyası kullanılır (aynı API).
`cdn.tailwindcss.com` (çalışma zamanı CSS derleyicisi) npm'de bir dosya olarak bulunmadığı için yerelleştirilmedi.

| Dosya | Bayt | SHA-256 (ilk 16) |
|---|---|---|
| `cannon@0.6.2/cannon.min.js` | 132199 | `54e8b646e97daef2` |
| `lucide@0.460.0/lucide.min.js` | 355975 | `1b22c6c04a1c69b7` |
| `pixi.js@7.4.2/pixi.min.js` | 456133 | `9ddba9cd78bc8610` |
| `simplex-noise@2.4.0/simplex-noise.js` | 16962 | `bbc9e3369cc4ffb7` |
| `three@0.128.0/build/three.min.js` | 603445 | `9274bbcec8d96168` |
| `three@0.128.0/build/three.min.js` | 603445 | `9274bbcec8d96168` |
| `three@0.128.0/examples/js/loaders/GLTFLoader.js` | 96550 | `5c15967ba830918a` |
| `three@0.128.0/examples/js/loaders/DRACOLoader.js` | 13453 | `bbd4a1bb08f05d9c` |
| `three@0.128.0/examples/js/postprocessing/EffectComposer.js` | 6271 | `4fc320fa31858477` |
| `three@0.128.0/examples/js/postprocessing/RenderPass.js` | 1746 | `57a549b2d6a947cd` |
| `three@0.128.0/examples/js/postprocessing/ShaderPass.js` | 1416 | `2e64890b8e4c4daf` |
| `three@0.128.0/examples/js/postprocessing/UnrealBloomPass.js` | 12612 | `1ed342b273e9b077` |
| `three@0.128.0/examples/js/shaders/CopyShader.js` | 606 | `6b5da4fe3b410286` |
| `three@0.128.0/examples/js/shaders/FXAAShader.js` | 46034 | `0ea1d37b0b4568fd` |
| `three@0.128.0/examples/js/shaders/LuminosityHighPassShader.js` | 1228 | `00ed0682e61ca207` |
| `three@0.128.0/examples/js/utils/SkeletonUtils.js` | 11872 | `cc2e2e1a3183ab55` |
| `three@0.170.0/build/three.module.js` | 1314681 | `ce1fa418de16a194` |
| `three@0.170.0/examples/jsm/loaders/RGBELoader.js` | 11377 | `f0e87d0008d9484d` |
| `three@0.170.0/examples/jsm/math/SimplexNoise.js` | 14351 | `9b8d541b77b0ddc7` |
| `three@0.170.0/examples/jsm/postprocessing/EffectComposer.js` | 4651 | `d234e578618fa816` |
| `three@0.170.0/examples/jsm/postprocessing/GTAOPass.js` | 16582 | `980b036767c439cf` |
| `three@0.170.0/examples/jsm/postprocessing/MaskPass.js` | 2231 | `328cf7db0da5d9be` |
| `three@0.170.0/examples/jsm/postprocessing/OutputPass.js` | 2524 | `32f879d217908767` |
| `three@0.170.0/examples/jsm/postprocessing/Pass.js` | 1706 | `b3c6128340eaa37e` |
| `three@0.170.0/examples/jsm/postprocessing/RenderPass.js` | 1941 | `6c9b8a539ea16e89` |
| `three@0.170.0/examples/jsm/postprocessing/ShaderPass.js` | 1576 | `3b28a1ee27e0eb96` |
| `three@0.170.0/examples/jsm/postprocessing/UnrealBloomPass.js` | 12410 | `3bd23a1097af75c7` |
| `three@0.170.0/examples/jsm/shaders/CopyShader.js` | 571 | `4e3346db194db56a` |
| `three@0.170.0/examples/jsm/shaders/GTAOShader.js` | 12990 | `e1f5dd89bca4ee67` |
| `three@0.170.0/examples/jsm/shaders/LuminosityHighPassShader.js` | 1147 | `9f4866f9abb2d96f` |
| `three@0.170.0/examples/jsm/shaders/OutputShader.js` | 1490 | `4944cecd49c0d4d1` |
| `three@0.170.0/examples/jsm/shaders/PoissonDenoiseShader.js` | 6614 | `3dab419b23529f8f` |
| `three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js` | 31768 | `c25b7930e570e9ec` |
| `three@0.180.0/build/three.core.min.js` | 381124 | `61ba0df005b05991` |
| `three@0.180.0/build/three.module.min.js` | 338908 | `e2b5ee6bccd38fd6` |
| `three@0.180.0/examples/jsm/loaders/GLTFLoader.js` | 114739 | `67ac5551fdafa6e3` |
| `three@0.180.0/examples/jsm/postprocessing/EffectComposer.js` | 8477 | `4b8c855f28eed257` |
| `three@0.180.0/examples/jsm/postprocessing/MaskPass.js` | 4694 | `7cd08eee9d5d6f55` |
| `three@0.180.0/examples/jsm/postprocessing/OutputPass.js` | 4029 | `f5b81c96e76b6b28` |
| `three@0.180.0/examples/jsm/postprocessing/Pass.js` | 4218 | `444b409c235ead98` |
| `three@0.180.0/examples/jsm/postprocessing/RenderPass.js` | 4112 | `fd91229aacc5830e` |
| `three@0.180.0/examples/jsm/postprocessing/ShaderPass.js` | 3228 | `e2500a5913b26bbf` |
| `three@0.180.0/examples/jsm/postprocessing/UnrealBloomPass.js` | 14388 | `d92742959879b461` |
| `three@0.180.0/examples/jsm/shaders/CopyShader.js` | 729 | `a33057d5ac91c433` |
| `three@0.180.0/examples/jsm/shaders/LuminosityHighPassShader.js` | 1291 | `5044f780b6e6cf86` |
| `three@0.180.0/examples/jsm/shaders/OutputShader.js` | 1876 | `353479f77a8d7e26` |
| `three@0.180.0/examples/jsm/utils/BufferGeometryUtils.js` | 35539 | `fda7e946b8e0b5ab` |
| `three@0.180.0/examples/jsm/utils/SkeletonUtils.js` | 11062 | `0761b1e003917b21` |
