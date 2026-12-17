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

  test('v1.0: Gestor de proyectos locales CRUD y persistencia tras recargar', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?autostart=1');

    await page.click('#btn-projects');
    await expect(page.locator('#projects-modal')).toBeVisible();
    await page.fill('#proj-new-name', 'Proyecto E2E Alpha');
    await page.click('#btn-proj-save-current');
    await expect(page.locator('#proj-active-name')).toHaveText('Proyecto E2E Alpha');

    await page.fill('#proj-new-name', 'Proyecto Blanco');
    await page.click('#btn-proj-new-blank');
    await expect(page.locator('#projects-modal')).toBeHidden();
    await expect(page.locator('#status-project-name')).toHaveText('Proyecto Blanco');
    await expect(page.locator('#status-counts')).toContainText('0 comps');

    // Reabrir gestor y abrir proyecto previo desde la lista
    await page.click('#btn-projects');
    await expect(page.locator('#projects-modal')).toBeVisible();
    const alphaRow = page.locator('#projects-list .proj-row', { hasText: 'Proyecto E2E Alpha' });
    await alphaRow.locator('button', { hasText: 'Abrir' }).click();
    await expect(page.locator('#projects-modal')).toBeHidden();
    await expect(page.locator('#status-project-name')).toHaveText('Proyecto E2E Alpha');

    // Persiste al recargar
    await page.reload();
    await page.click('#btn-projects');
    await expect(page.locator('#projects-list')).toContainText('Proyecto E2E Alpha');
    expect(errors).toEqual([]);
  });

  test('v1.0: Custom IC global, edicion interna con breadcrumb y retorno', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?autostart=1');

    // Construir subcircuito minimo con SWITCH + LED
    await page.click('#btn-script');
    await page.fill(
      '#script-input',
      'place in1 = SWITCH label="IN_A" at -100,0\nplace out1 = LED label="OUT_Y" at 100,0\nconnect in1.out -> out1.in0'
    );
    await page.click('#script-run');
    await page.keyboard.press('Escape');

    // Empaquetar como Custom IC
    await page.click('#btn-custom-ic');
    await page.fill('#custom-ic-name', 'BUF_E2E');
    await page.click('#btn-confirm-custom-ic');
    await expect(page.locator('#custom-ic-modal')).toBeHidden();

    // Abrir categoria Mis Chips (IC) si esta colapsada y entrar al editor interno
    const icEditBtn = page.locator('[id^="btn-lib-edit-ic-"]').first();
    await icEditBtn.scrollIntoViewIfNeeded();
    await icEditBtn.click();

    await expect(page.locator('#ic-edit-breadcrumb')).toBeVisible();
    await expect(page.locator('#ic-edit-breadcrumb')).toContainText('BUF_E2E');

    await page.click('#btn-ic-save-exit');
    await expect(page.locator('#ic-edit-breadcrumb')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('v1.0: Cambio de idioma ES/EN en vivo y recuperacion segura ante localStorage corrupto', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?autostart=1');

    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await page.click('#btn-lang-toggle');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#btn-projects')).toContainText('Projects');
    await expect(page.locator('#status-sim-text')).toContainText('SIMULATION');

    await page.click('#btn-lang-toggle');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');

    // Simular almacenamiento local corrupto y verificar recuperacion limpia sin pageerror
    await page.evaluate(() => {
      localStorage.setItem('logicstudio_pro_v1_projects_index', '{corrupt_json');
      localStorage.setItem('logicstudio_pro_beta04_autosave', '{corrupt_autosave');
    });
    await page.reload();
    await expect(page.locator('[data-testid="main-canvas"]')).toBeVisible();
    await expect(page.locator('#storage-recovery-banner')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Pre-1.0: Academia 16 lecciones y diagramas, docs de catalogo, compañero ⇄, Raycaster Abierto y Memoria Libre', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?autostart=1');

    // 1. Academia: 16 lecciones, tracks y diagrama visual interactivo
    await page.click('#btn-learn');
    await expect(page.locator('#learn-modal')).toBeVisible();
    await expect(page.locator('#learn-progress-text')).toHaveText('0/16');
    await expect(page.locator('#learn-visual-aid')).toBeVisible();
    await page.locator('#learn-tracks button', { hasText: 'Sistemas' }).click();
    await expect(page.locator('#learn-list')).toContainText('Raycaster');
    await page.keyboard.press('Escape');

    // 2. Biblioteca: popover de info (?) por componente
    const infoBtn = page.locator('.lib-info-btn[data-info-type="BIN2BCD_N"]').first();
    await infoBtn.scrollIntoViewIfNeeded();
    await infoBtn.click({ force: true });
    await expect(page.locator('#lib-doc-popover')).toBeVisible();
    await expect(page.locator('#lib-doc-popover')).toContainText('BCD');
    await page.click('#btn-close-lib-doc');
    await expect(page.locator('#lib-doc-popover')).toBeHidden();

    // 3. Inspector: guía rápida y swap ⇄ al chip compañero/inverso
    await page.keyboard.press('Control+k');
    await page.fill('#cmd-palette-input', '[BIN2BCD_N]');
    await page.keyboard.press('Enter');
    await expect(page.locator('#insp-doc-card')).toBeVisible();
    const swapBtn = page.locator('#insp-doc-card .insp-comp-swap').first();
    await expect(swapBtn).toBeVisible();
    await swapBtn.click();
    await expect(page.locator('#inspector-title')).toContainText('BCD');

    // 4. Raycaster Abierto: Estudio y radar 2D en Inspector
    await page.keyboard.press('Control+k');
    await page.fill('#cmd-palette-input', '[RAYCAST_CORE]');
    await page.keyboard.press('Enter');
    await expect(page.locator('#insp-ray-studio')).toBeVisible();
    await expect(page.locator('#insp-ray-radar')).toBeVisible();
    await page.selectOption('#insp-ray-mode', 'explorer');
    await page.selectOption('#insp-ray-palette', 'blueprint');

    // 5. Memoria Libre: Pintor RGB332, dimensiones y Piano Roll cromático
    await page.keyboard.press('Control+k');
    await page.fill('#cmd-palette-input', '[RAM_N]');
    await page.keyboard.press('Enter');
    await page.click('#insp-open-hex');
    await expect(page.locator('#mem-modal')).toBeVisible();
    await page.locator('#mem-modal .mem-tabs button').nth(1).click();
    await page.click('#mem-vmode-rgb332');
    await expect(page.locator('#mem-rgb-preview')).toBeVisible();
    await page.selectOption('#mem-visual-dims', '8x8');
    await page.locator('#mem-modal .mem-tabs button').nth(2).click();
    await expect(page.locator('#mem-music-oct')).toBeVisible();
    await page.selectOption('#mem-music-oct', '5');
    await expect(page.locator('#mem-music-notes')).toContainText('Do5');

    expect(errors).toEqual([]);
  });

  test('v1.0 Movil Horizontal (844x390), Touch Dock y Conversor N-Pines (BITS_TO_BUS)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/?autostart=1');

    // Touch Dock y botón de piezas visible en modo compacto/horizontal sin desbordar horizontalmente
    await expect(page.locator('#touch-dock')).toBeVisible();
    await expect(page.locator('#btn-topbar-lib')).toBeVisible();
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflowX).toBeLessThanOrEqual(2);

    // Cambiar herramientas del Touch Dock
    await page.click('#btn-touch-wire');
    await expect(page.locator('#btn-touch-wire')).toHaveClass(/active/);
    await page.click('#btn-touch-pan');
    await expect(page.locator('#btn-touch-pan')).toHaveClass(/active/);
    await page.click('#btn-touch-select');

    // Abrir Biblioteca deslizante, buscar Conversor Pines->Bus y añadir (cierra drawer en movil automáticamente)
    await page.click('#btn-touch-lib');
    await expect(page.locator('#sidebar-left')).not.toHaveClass(/collapsed/);
    await page.fill('#component-search', 'BITS_TO_BUS');
    await page.locator('.lib-item', { hasText: 'Conversor Pines' }).first().click();
    await expect(page.locator('#sidebar-left')).toHaveClass(/collapsed/);

    // Inspector muestra configurador de N pines (2..64) y auto-cableado de switches
    await expect(page.locator('#insp-bus-packer-card')).toBeVisible();
    await page.fill('#insp-npins-input', '5');
    await page.click('#insp-wire-switches');
    await expect(page.locator('#status-counts')).toContainText('comps');

    // Verificar que modales caben dentro del alto horizontal (390px)
    await page.click('#btn-topbar-more');
    await page.click('#topbar-more-menu #btn-settings');
    await expect(page.locator('#settings-modal')).toBeVisible();
    const modalFits = await page.evaluate(() => {
      const card = document.querySelector('#settings-modal .modal-card') as HTMLElement | null;
      return card ? card.getBoundingClientRect().height <= window.innerHeight : false;
    });
    expect(modalFits).toBe(true);
    await page.keyboard.press('Escape');

    expect(errors).toEqual([]);
  });
});
