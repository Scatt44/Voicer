# Diktofonas LT
Lietuviškas diktavimas naršyklėje. Garsas apdorojamas tik įrenginyje.

## Paleidimas per GitHub Pages
1. Sukurkite viešą saugyklą ir įkelkite visus šiuos failus į jos šaknį.
2. Settings → Pages → Deploy from a branch → main / root.
3. Atidarykite gautą adresą, palaukite, kol atsisiųs modelis, ir įsidiekite programą.

## Privatumas
Iš interneto tik atsisiunčiami failai (GitHub, jsDelivr, Hugging Face); jie mato jūsų IP adresą.
Garsas ir tekstas niekur nesiunčiami. Tekstas laikomas sessionStorage.

## Licencijos
Modelis: agirdi (Kristijonas Raudys, MIT), mokytas su LIEPA-3 (CC BY 4.0).

## Telefonų suderinamumas
Visuose įrenginiuose naudojamas agirdi-ONNX: su WebGPU arba, jo nesant, procesoriumi (lėčiau). Jei su WebGPU kyla bėdų, prie adreso pridėkite `?cpu`.
