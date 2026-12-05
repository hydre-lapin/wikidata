(() => {
  const registry = window.__wmAverageFeatures ||= {};
  registry.settings = {
    create(core) {
      const SETTINGS_KEY = 'wm_feature_settings_v1';
      const SETTINGS_BUTTON_SEEN_KEY = 'wm_settings_button_seen_v1';
      const DEFAULTS = Object.freeze({
        collectionPrices: true,
        marketplacePrice: true,
        bulkPriceLoader: true,
        ranking: true,
        packRecap: true
      });
      const categories = [
        { title: 'Prix', description: 'Prix moyens dans ta collection et sur le Marketplace.', items: [
          ['collectionPrices', 'Prix moyens dans ma collection', 'Affiche le prix moyen sur les cartes de ta collection.'],
          ['marketplacePrice', 'Prix moyen sur Marketplace', 'Affiche le prix moyen sur la fiche d’une annonce.']
        ]},
        { title: 'Classement', description: 'Charge les prix de ta collection puis classe les cartes les plus chères.', items: [
          ['bulkPriceLoader', 'Chargement des prix', 'Ajoute Charger les prix à la collection.'],
          ['ranking', 'Classement Plus chères', 'Trie les cartes connues par prix moyen décroissant.']
        ]},
        { title: 'Paquets', description: 'Prix des cartes obtenues après ouverture.', items: [
          ['packRecap', 'Récapitulatif des prix', 'Affiche le prix moyen de chaque carte après un paquet.']
        ]}
      ];
      const { readLocalValue, writeLocalValue } = core;

      function getSettings() {
        const saved = readLocalValue(SETTINGS_KEY);
        const settings = { ...DEFAULTS };
        if (saved && typeof saved === 'object') {
          for (const key of Object.keys(DEFAULTS)) {
            if (typeof saved[key] === 'boolean') settings[key] = saved[key];
          }
        }
        return settings;
      }

      function isEnabled(key) {
        return Object.prototype.hasOwnProperty.call(DEFAULTS, key) && getSettings()[key] === true;
      }

      function saveSettings(settings) {
        const clean = {};
        for (const key of Object.keys(DEFAULTS)) clean[key] = settings?.[key] !== false;
        writeLocalValue(SETTINGS_KEY, clean);
        return clean;
      }

      function openSettings() {
        document.getElementById('wm-settings-overlay')?.remove();
        let draft = getSettings();
        const overlay = document.createElement('div');
        overlay.id = 'wm-settings-overlay';
        overlay.className = 'wm-modal-overlay wm-settings-overlay';
        const modal = document.createElement('div');
        modal.className = 'wm-modal wm-settings-modal';
        const header = document.createElement('div');
        header.className = 'wm-settings-header';
        const headingWrap = document.createElement('div');
        const title = document.createElement('h2');
        title.textContent = 'Paramètres';
        const subtitle = document.createElement('p');
        subtitle.textContent = 'Choisis les outils de prix et de collection à utiliser.';
        headingWrap.append(title, subtitle);
        const closeButton = document.createElement('button');
        closeButton.type = 'button';
        closeButton.className = 'wm-settings-close';
        closeButton.textContent = '×';
        closeButton.setAttribute('aria-label', 'Fermer les paramètres');
        header.append(headingWrap, closeButton);
        const body = document.createElement('div');
        body.className = 'wm-settings-body';
        const inputs = new Map();

        for (const category of categories) {
          const section = document.createElement('section');
          section.className = 'wm-settings-section';
          const sectionHead = document.createElement('div');
          sectionHead.className = 'wm-settings-section-head';
          const sectionTitle = document.createElement('h3');
          sectionTitle.textContent = category.title;
          const sectionDescription = document.createElement('p');
          sectionDescription.textContent = category.description;
          sectionHead.append(sectionTitle, sectionDescription);
          const list = document.createElement('div');
          list.className = 'wm-settings-list';

          for (const [key, labelText, descriptionText] of category.items) {
            const row = document.createElement('label');
            row.className = 'wm-settings-row';
            const copy = document.createElement('span');
            copy.className = 'wm-settings-copy';
            const label = document.createElement('strong');
            label.textContent = labelText;
            const description = document.createElement('span');
            description.textContent = descriptionText;
            copy.append(label, description);
            const toggle = document.createElement('span');
            toggle.className = 'wm-settings-toggle';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = draft[key] === true;
            input.addEventListener('change', () => {
              draft[key] = input.checked;
              row.classList.toggle('is-enabled', input.checked);
            });
            inputs.set(key, input);
            const track = document.createElement('span');
            track.className = 'wm-settings-track';
            const knob = document.createElement('span');
            knob.className = 'wm-settings-knob';
            track.append(knob);
            toggle.append(input, track);
            row.classList.toggle('is-enabled', input.checked);
            row.append(copy, toggle);
            list.append(row);
          }
          section.append(sectionHead, list);
          body.append(section);
        }

        const footer = document.createElement('div');
        footer.className = 'wm-settings-footer';
        const note = document.createElement('span');
        note.className = 'wm-settings-note';
        note.textContent = 'Les changements sont appliqués après rechargement de la page.';
        const actions = document.createElement('div');
        actions.className = 'wm-settings-actions';
        const resetButton = document.createElement('button');
        resetButton.type = 'button';
        resetButton.className = 'wm-tool-button wm-settings-reset';
        resetButton.textContent = 'Tout réactiver';
        resetButton.addEventListener('click', () => {
          draft = { ...DEFAULTS };
          for (const input of inputs.values()) {
            input.checked = true;
            input.closest('.wm-settings-row')?.classList.add('is-enabled');
          }
        });
        const cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.className = 'wm-tool-button wm-secondary-button';
        cancelButton.textContent = 'Annuler';
        const applyButton = document.createElement('button');
        applyButton.type = 'button';
        applyButton.className = 'wm-tool-button';
        applyButton.textContent = 'Appliquer';
        applyButton.addEventListener('click', () => {
          saveSettings(draft);
          location.reload();
        });
        actions.append(resetButton, cancelButton, applyButton);
        footer.append(note, actions);

        const close = () => {
          document.removeEventListener('keydown', onKeyDown);
          overlay.remove();
        };
        const onKeyDown = (event) => {
          if (event.key === 'Escape') close();
        };
        closeButton.addEventListener('click', close);
        cancelButton.addEventListener('click', close);
        overlay.addEventListener('click', (event) => {
          if (event.target === overlay) close();
        });
        document.addEventListener('keydown', onKeyDown);
        modal.append(header, body, footer);
        overlay.append(modal);
        document.body.append(overlay);
      }

      function ensureButton() {
        const existingSlot = document.getElementById('wm-settings-currency-slot');
        const currencyButtons = [...document.querySelectorAll('button[aria-label="Ouvrir la boutique WikiBidous"]')];
        const desktopCurrencyButton = currencyButtons.find((button) => {
          const parent = button.parentElement;
          return parent?.classList?.contains('fixed') &&
            parent.classList.contains('right-0') &&
            parent.classList.contains('md:block');
        });
        const currencyButton = desktopCurrencyButton || currencyButtons.find(
          (button) => button.getClientRects().length > 0
        );
        if (!currencyButton?.parentElement) {
          existingSlot?.remove();
          document.getElementById('wm-settings-button')?.remove();
          return;
        }
        const host = currencyButton.parentElement;
        let slot = existingSlot;
        if (!slot || slot.parentElement !== host) {
          slot?.remove();
          slot = document.createElement('div');
          slot.id = 'wm-settings-currency-slot';
          slot.className = 'wm-settings-currency-slot';
          currencyButton.insertAdjacentElement('afterend', slot);
        }
        let button = document.getElementById('wm-settings-button');
        if (!button) {
          button = document.createElement('button');
          button.id = 'wm-settings-button';
          button.type = 'button';
          button.className = 'wm-settings-launch';
          button.title = 'Paramètres de WikiMastersTools';
          button.setAttribute('aria-label', 'Ouvrir les paramètres de l’extension');
          const icon = document.createElement('span');
          icon.className = 'wm-settings-launch-icon';
          icon.textContent = '⚙';
          const text = document.createElement('span');
          text.textContent = 'Paramètres';
          button.append(icon, text);
          button.addEventListener('click', () => {
            writeLocalValue(SETTINGS_BUTTON_SEEN_KEY, true);
            button.classList.remove('wm-settings-launch-attention');
            openSettings();
          });
        }
        button.classList.toggle(
          'wm-settings-launch-attention',
          readLocalValue(SETTINGS_BUTTON_SEEN_KEY) !== true
        );
        if (button.parentElement !== slot) slot.append(button);
      }

      return { SETTINGS_KEY, SETTINGS_BUTTON_SEEN_KEY, DEFAULTS, getSettings, isEnabled, saveSettings, ensureButton, openSettings };
    }
  };
})();