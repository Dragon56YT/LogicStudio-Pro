import { expect, test } from '@playwright/test';

const THEMES = ['cyber', 'blueprint', 'clean'] as const;

test.describe('LogicStudio Pro — Suite E2E completa', () => {
  test('Onboarding 3 pasos en primer arranque y omision con ?autostart=1', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const tour = page.locator('#onboarding-tour');
    await expect(tour).toBeVisible();
    await expect(tour).toContainText('1/3');

    await page.click('#onboarding-next');
    await expect(tour).toContainText('2/3');

    await page.click('#onboarding-next');
    await expect(tour).toContainText('3/3');

    await page.click('#onboarding-next');
    await expect(tour).toBeHidden();

    // Persiste en localStorage tras recargar
    await page.reload();
    await expect(tour).toBeHidden();

    // Limpiar localStorage y verificar que ?autostart=1 lo omite automaticamente
    await page.evaluate(() => localStorage.clear());
    await page.goto('/?autostart=1');
    await expect(page.locator('#onboarding-tour')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('Cubre los 3 temas y distintos tamanos de ventana (1440x900, 1180x800, 390x844)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?autostart=1');
    await expect(page.locator('[data-testid="main-canvas"]')).toBeVisible();

    for (const theme of THEMES) {
      await page.selectOption('#theme-selector', theme);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }

    // Atajo rapido en barra inferior cicla temas
    await page.click('#btn-statusbar-theme');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'cyber');
    await page.click('#btn-statusbar-theme');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'blueprint');

    // Viewport compacto (<1280px): botones secundarios agrupados en menu compacto
    await page.setViewportSize({ width: 1180, height: 800 });
    await expect(page.locator('#btn-topbar-more')).toBeVisible();
    await page.click('#btn-topbar-more');
    await expect(page.locator('#topbar-more-menu')).toBeVisible();
    await page.click('#topbar-more-menu #btn-settings');
    await expect(page.locator('#settings-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#settings-modal')).toBeHidden();

    // Viewport movil (390x844): sin desbordamiento horizontal ni errores
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('[data-testid="main-canvas"]')).toBeVisible();
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });

  test('Busqueda con boton limpiar, Ctrl+K flechas, focus trap/retorno y ExportModal', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?autostart=1');

    // Boton X para limpiar busqueda dentro de #component-search
    const searchInput = page.locator('#component-search');
    await searchInput.fill('ALU');
    await expect(page.locator('#btn-clear-search')).toBeVisible();
    await page.click('#btn-clear-search');
    await expect(searchInput).toHaveValue('');
    await expect(page.locator('#btn-clear-search')).toBeHidden();

    // Focus trap y retorno del foco en modal
    const cmdTrigger = page.locator('#btn-cmd-palette');
    await cmdTrigger.focus();
    await cmdTrigger.click();
    await expect(page.locator('#cmd-palette-modal')).toBeVisible();
    await expect(page.locator('#cmd-palette-input')).toBeFocused();

    // Tab cicla dentro del modal sin escapar al documento de fondo
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const insideModal = await page.evaluate(() => {
        const modal = document.getElementById('cmd-palette-modal');
        return Boolean(modal && modal.contains(document.activeElement));
      });
      expect(insideModal).toBe(true);
    }

    // Escape cierra modal y devuelve el foco al disparador
    await page.keyboard.press('Escape');
    await expect(page.locator('#cmd-palette-modal')).toBeHidden();
    await expect(cmdTrigger).toBeFocused();

    // Ctrl+K con flechas ↑/↓ y Enter anade chip y activa indicador de cambios sin exportar
    await page.keyboard.press('Control+k');
    await expect(page.locator('#cmd-palette-modal')).toBeVisible();
    await page.locator('#cmd-palette-input').fill('LED Digital');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(page.locator('#cmd-palette-modal')).toBeHidden();
    await expect(page.locator('#unexported-pill')).toBeVisible();

    // Selector de nombre al exportar .lspro limpia el indicador tras confirmar
    await page.click('#unexported-pill');
    await expect(page.locator('#export-modal')).toBeVisible();
    await page.fill('#export-filename-input', 'mi_circuito_e2e');
    await expect(page.locator('#export-filename-preview')).toHaveText('mi_circuito_e2e.lspro');

    const downloadPromise = page.waitForEvent('download');
    await page.click('#btn-confirm-export');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('mi_circuito_e2e.lspro');
    await expect(page.locator('#export-modal')).toBeHidden();
    await expect(page.locator('#unexported-pill')).toBeHidden();
  });

  test('Aviso de etiquetas duplicadas en Custom IC e indicador clickable de oscilacion', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?autostart=1');

    // Construir circuito con etiquetas de entrada duplicadas ("DUP") via LogicScript
    await page.click('#btn-script');
    await expect(page.locator('#script-modal')).toBeVisible();
    await page.fill(
      '#script-input',
      [
        'place a = SWITCH label="DUP" at -200,-40',
        'place b = SWITCH label="DUP" at -200,40',
        'place g = AND at 0,0',
        'place out = LED label="Y" at 200,0',
        'connect a.out -> g.in0',
        'connect b.out -> g.in1',
        'connect g.out -> out.in0'
      ].join('\n')
    );
    await page.click('#script-run');
    await page.keyboard.press('Escape');

    await page.click('#btn-custom-ic');
    await expect(page.locator('#custom-ic-modal')).toBeVisible();
    await expect(page.locator('#custom-ic-dup-warning')).toBeVisible();
    await expect(page.locator('#custom-ic-dup-warning')).toContainText('DUP');
    await page.keyboard.press('Escape');

    // Circuito oscilante (NOT conectado a si mismo) activa indicador clickable en barra inferior
    await page.click('#btn-script');
    await page.fill('#script-input', 'place osc_n = NOT label="OSC_NOT" at 120,80\nconnect osc_n.out -> osc_n.in0');
    await page.click('#script-run');
    await page.keyboard.press('Escape');

    const conflictBtn = page.locator('#conflict-indicator');
    await expect(conflictBtn).toBeVisible();
    await conflictBtn.click();
    // Centrar en el bloque conflictivo lo selecciona y abre el Inspector declarativo
    await expect(page.locator('#sidebar-right')).toBeVisible();
    await expect(page.locator('#inspector-title')).toContainText('NOT');
  });
});
