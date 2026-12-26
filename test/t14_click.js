// 14. A press is a held force: it settles into a dimple under the finger, follows a drag, and springs back when released.
// A press off the tank does nothing. Two fingers make two dimples. Synthetic pointer events: no real touch screen.
await flush(); put("damp", 2); T.send({ t: "reset", seed: 5 }); let ok = true;
const fire = (type, id, x, y) => { const [cx, cy] = T.where(x, y); $("stage").dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: cx, clientY: cy, pointerType: "touch", bubbles: true })); };
const look = async (steps) => { await T.run(steps); const a = cut((await T.dump()).a); let m = 0, at = 0, top = 0; for (let i = 0; i < a.length; i++) { if (-a[i] > m) { m = -a[i]; at = i; } top = Math.max(top, Math.abs(a[i])); } return { a, mm: m * 1e3, top: top * 1e3, x: (at % N + 0.5) / N, y: (Math.floor(at / N) + 0.5) / N }; };
const at = (f, x, y) => f.a[Math.floor(y * N) * N + Math.floor(x * N)] * 1e3;
fire("pointerdown", 1, 0.25, 0.7); let f = await look(360), good = Math.hypot(f.x - 0.25, f.y - 0.7) < 0.02 && Math.abs(f.mm / 3 - 1) < 0.1; ok &&= good;
out.push(`  held 6 s at (0.25, 0.70): dimple ${f.mm.toFixed(3)} mm deep at (${f.x.toFixed(3)}, ${f.y.toFixed(3)}), meant to be 3 mm ${verdict(good)}`);
fire("pointermove", 1, 0.6, 0.4); f = await look(360); good = Math.hypot(f.x - 0.6, f.y - 0.4) < 0.02 && Math.abs(at(f, 0.25, 0.7)) < 0.3; ok &&= good;
out.push(`  dragged to (0.60, 0.40), 6 s on: dimple ${f.mm.toFixed(3)} mm at (${f.x.toFixed(3)}, ${f.y.toFixed(3)}); old spot now ${at(f, 0.25, 0.7).toFixed(3)} mm ${verdict(good)}`);
fire("pointerdown", 2, 0.2, 0.2); f = await look(360); good = Math.abs(at(f, 0.6, 0.4) / -3 - 1) < 0.1 && Math.abs(at(f, 0.2, 0.2) / -3 - 1) < 0.1; ok &&= good;
out.push(`  second finger at (0.20, 0.20): ${at(f, 0.6, 0.4).toFixed(3)} mm under the first, ${at(f, 0.2, 0.2).toFixed(3)} mm under the second ${verdict(good)}`);
fire("pointerup", 1, 0.6, 0.4); fire("pointerup", 2, 0.2, 0.2); f = await look(3); const early = f.top; f = await look(9); const sprung = f.top; f = await look(900); good = early > sprung && sprung > 0.05 && f.top < 0.05; ok &&= good;
out.push(`  released: the water is ${early.toFixed(3)} mm out after 0.05 s, ${sprung.toFixed(3)} mm after 0.2 s, ${f.top.toFixed(4)} mm after 15 s (springs back, then settles) ${verdict(good)}`);
T.send({ t: "reset", seed: 5 }); fire("pointerdown", 3, 1.2, 0.5); f = await look(30); ok &&= f.top === 0; out.push(`  press off the tank: ${f.top} mm`);
out.unshift(`14 press, drag, release: ${verdict(ok)}`);
