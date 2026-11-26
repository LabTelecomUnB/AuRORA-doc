/** Captura a UI atual com respostas locais fictícias. Veja scripts/README.md. */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { admin, now, response, sessions, state } from './manual-fixtures.mjs';

const require = createRequire(new URL('../../AuRORA/tests-e2e/package.json', import.meta.url));
const { chromium } = require('playwright');
const app = process.env.MANUAL_APP_URL || 'http://127.0.0.1:3300';
const output = fileURLToPath(new URL('../docs/assets/images/manual/', import.meta.url));
const only = process.argv.slice(2);
const errors = [];
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:8800');
  res.setHeader('Access-Control-Allow-Origin', app);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', 'content-type,idempotency-key');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (url.pathname === '/antennas/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(': dados de demonstração\n\n');
    const interval = setInterval(() => res.write(': keepalive\n\n'), 10_000);
    req.on('close', () => clearInterval(interval));
    return;
  }
  try {
    const data = response(req.method, url.pathname, url.searchParams);
    res.writeHead(data === null && url.pathname === '/users/me' ? 401 : 200, {
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify(data));
  } catch (error) {
    errors.push(error.message);
    res.writeHead(501, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 'capture_fixture_missing', status: 501 }));
  }
});

let browser;
let page;
let context;
try {
  await new Promise((resolve, reject) =>
    server.listen(8800, '127.0.0.1', resolve).once('error', reject),
  );
  await mkdir(output, { recursive: true });
  browser = await chromium.launch({ headless: true });
  const go = async (path) => {
    await page.goto(`${app}${path}`);
    await page.locator('h1').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    if (await page.getByText('Something went wrong!', { exact: false }).count())
      throw new Error(await page.locator('body').innerText());
  };
  const shot = async (name, path, prepare, fullPage = false) => {
    if (only.length && !only.includes(name)) return;
    console.log(`Capturando ${name}...`);
    await context?.close();
    context = await browser.newContext({
      viewport: {
        width: 1440,
        height: [
          'rastreamento-agendamento',
          'rastreamento-pendencias',
          'antena-cadastro',
          'usuario-formulario',
        ].includes(name)
          ? 1280
          : 1000,
      },
      deviceScaleFactor: 1,
      locale: 'pt-BR',
      timezoneId: 'America/Belem',
      colorScheme: 'light',
      reducedMotion: 'reduce',
    });
    await context.addInitScript(() => {
      localStorage.setItem('aurora-language', 'pt');
      localStorage.setItem('aurora-theme', 'light');
    });
    page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.clock.setFixedTime(new Date(now));
    page.on('pageerror', (error) => errors.push(error.message));
    if (path) await go(path);
    if (prepare) await prepare();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${output}${name}.png`, fullPage, animations: 'disabled' });
    console.log(`${name}.png`);
  };
  state.authenticated = false;
  await shot('acesso-login', '/login');
  await shot('acesso-recuperacao', '/password-reset/request');
  state.authenticated = true;
  state.warning = true;
  await shot('acesso-expiracao', '/antennas', () =>
    page.getByRole('dialog', { name: 'Sessão prestes a expirar', exact: true }).waitFor(),
  );
  state.warning = false;
  await shot('antenas-lista', '/antennas');
  await shot('interface-menu', '/antennas', () =>
    page.getByRole('button', { name: new RegExp(admin.name) }).click(),
  );
  await shot('antena-visao-geral', '/antennas/1', undefined, true);
  await shot('antena-bloqueada', '/antennas/3', undefined, true);
  await shot('controle', '/antennas/1?tab=control', undefined, true);
  await shot('controle-confirmacao', '/antennas/1?tab=control', async () => {
    await page.getByLabel('Azimute desejado', { exact: true }).fill('150');
    await page.getByLabel('Elevação desejada', { exact: true }).fill('50');
    await page.getByLabel('Velocidade de azimute (°/s)', { exact: true }).fill('0.2');
    await page.getByLabel('Velocidade de elevação (°/s)', { exact: true }).fill('0.2');
    await page.getByRole('button', { name: 'Mover antena', exact: true }).click();
    await page.getByRole('dialog', { name: 'Confirmar movimentação' }).waitFor();
  });
  await shot('controle-parada', '/antennas/2?tab=control', () =>
    page.getByRole('button', { name: 'Tipo de parada', exact: true }).last().click(),
  );
  await shot('historico', '/antennas/1?tab=history', undefined, true);
  await shot('diagnostico', '/antennas/4?tab=diagnostics', undefined, true);
  await shot('antena-cadastro', '/antennas', () =>
    page.getByRole('button', { name: 'Nova antena', exact: true }).click(),
  );
  await shot('antena-configuracao', '/antennas/1?tab=configuration', undefined, true);
  await shot('antena-calibracao', '/antennas/1?tab=configuration', async () => {
    await page.getByRole('button', { name: 'Calibrar', exact: true }).click();
    await page
      .getByRole('button', { name: 'Revisar calibração', exact: true })
      .scrollIntoViewIfNeeded();
  });
  await shot('satelites-skyplot', '/satellites');
  await shot('satelites-mapa', '/satellites', () =>
    page.getByRole('tab', { name: 'Mapa', exact: true }).click(),
  );
  await shot('satelites-elevacao', '/satellites', () =>
    page.getByRole('tab', { name: 'Elevação', exact: true }).click(),
  );
  await shot('rastreamento-agendamento', '/satellites', () =>
    page.getByRole('button', { name: 'Agendar', exact: true }).first().click(),
  );
  state.pending = true;
  await shot('rastreamento-pendencias', '/satellites', () =>
    page.getByRole('button', { name: 'Agendar', exact: true }).first().click(),
  );
  state.pending = false;
  await shot('rastreamentos-agenda', '/tracking');
  await shot('rastreamento-detalhe', `/tracking/${sessions[0].id}`);
  await shot('satelite-cadastro', '/satellites', async () => {
    await page.getByRole('button', { name: 'Adicionar satélite', exact: true }).click();
    await page.getByLabel('Nome ou número NORAD', { exact: true }).fill('NOAA');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await page.getByText('NOAA 20', { exact: false }).waitFor();
  });
  await shot('usuarios', '/admin/users');
  await shot('usuario-formulario', '/admin/users', () =>
    page.getByRole('button', { name: 'Novo usuário', exact: true }).click(),
  );
  await shot('auditoria', '/admin/audit');
  await shot('auditoria-detalhe', '/admin/audit', () =>
    page
      .getByRole('button', { name: /detalhes/i })
      .first()
      .click(),
  );
  if (errors.length) throw new Error([...new Set(errors)].join('\n'));
} catch (error) {
  if (page) {
    console.error(
      await page
        .locator('body')
        .innerText()
        .catch(() => ''),
    );
    await page.screenshot({ path: '/tmp/aurora-manual-capture-error.png' }).catch(() => {});
  }
  console.error([...new Set(errors)].join('\n'));
  throw error;
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
