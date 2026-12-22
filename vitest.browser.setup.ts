// vite の define で process.env を置き換えない。値が文字列に固定され、vi.stubEnv で差し替えられなくなるため
Object.assign(globalThis, { process: { env: { NODE_ENV: 'test' } } });

// 実マウスを要素に反応させない。描画した要素がマウスの位置に重なると、テストが送る前に pointerenter が届き、hover での先読みが始まるため。
// fireEvent のイベントは、この指定があっても届く
document.body.style.pointerEvents = 'none';
