import puppeteer from 'puppeteer';

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  page.on('console', msg => {
    if (msg.type() === 'error') console.log('BROWSER_CONSOLE_ERROR:', msg.text());
  });
  
  page.on('pageerror', err => {
    console.log('BROWSER_PAGE_ERROR:', err.toString());
  });

  console.log('Navigating to localhost:5175...');
  await page.goto('http://localhost:5175', { waitUntil: 'networkidle2' });
  console.log('Done waiting. Extracting inner text...');
  
  const text = await page.evaluate(() => document.body.innerText);
  console.log('PAGE TEXT BEGIN:');
  console.log(text.substring(0, 500));
  console.log('PAGE TEXT END');

  await browser.close();
})();
