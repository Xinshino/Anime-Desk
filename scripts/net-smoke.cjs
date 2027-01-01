const { app, session } = require('electron');
app.whenReady().then(async () => {
  for (const url of ['https://ani.gamer.com.tw/', 'https://ani.gamer.com.tw/animeRef.php?sn=114286']) {
    for (const redirect of ['follow', 'manual']) {
      try {
        const r = await session.defaultSession.fetch(url, { redirect, credentials: 'include' });
        console.log(JSON.stringify({ url, redirect, responseUrl: r.url, status: r.status, location: r.headers.get('location'), length: (await r.text()).length }));
      } catch (e) { console.log(e.message); }
    }
  }
  app.quit();
});
