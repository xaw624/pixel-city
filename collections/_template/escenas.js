// Plantilla de colección en código (motor pixel-city). Este archivo se carga en el WebView
// DESPUÉS de scene.js: todas sus funciones (rng, ri, pick, rgb, css, mix, rect, makeRidge,
// spawnPerson, drawPerson, palette, lit...) están a mano como globales.
//
// Cada escenario se registra en SCENES con el mismo contrato que los de scene.js
// (beach, mountain, village, farm, cyber): create, draw, front y opcionales ambient, step,
// life y tint. Lee createVillage / drawVillage / drawVillageFront / stepVillage /
// drawVillageLife en scene.js como ejemplo completo. La clave en SCENES debe ser igual a w.scene.
//
// Este ejemplo solo reutiliza el pueblo navideño para probar que el paquete carga:
//   preview.html?pack=_template&scene=ejemplo&hour=20&sim=20
(function () {
    "use strict";

    function createEjemplo(W, H, seed, opts) {
        var w = createVillage(W, H, seed, opts);
        w.scene = "ejemplo";                 // debe coincidir con la clave en SCENES
        w.hero = Math.round(W / 2);          // pixel de arte que el teléfono centra (motivo principal)
        return w;
    }

    SCENES.ejemplo = {
        create: createEjemplo,
        draw: SCENES.village.draw,
        front: SCENES.village.front,
        ambient: SCENES.village.ambient,
        step: SCENES.village.step,
        life: SCENES.village.life
    };
})();
