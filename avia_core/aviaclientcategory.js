(function() {
    if (window.__AVIA_CATEGORY_SETTINGS__) return;
    window.__AVIA_CATEGORY_SETTINGS__ = true;

    const categoryRegisteredItems = [];

    function inject() {
        if (document.getElementById('avia-cloned-settings')) return;

        const target = [...document.querySelectorAll('span')].find(s => s.textContent.trim() === "User Settings");
        if (!target) return;

        const container = target.parentElement;
        if (!container) return;

        const clone = container.cloneNode(true);
        clone.id = "avia-cloned-settings";

        const header = clone.querySelector(':scope > span');
        if (header) header.textContent = "AVIA CLIENT SETTINGS";

        const list = clone.querySelector(':scope > div');
        if (list) list.innerHTML = "";

        container.parentNode.insertBefore(clone, container.nextSibling);

        renderCategoryItems();
    }

    function findCategoryTemplateButton() {
        return [...document.querySelectorAll('a')].find(a => {
            if (a.closest('#avia-cloned-settings')) return false;
            if (a.hasAttribute('data-avia-category-id')) return false;

            const ripple = a.querySelector(':scope > md-ripple');
            const layout = a.querySelector(':scope > div');
            if (!ripple || !layout) return false;

            const icon = layout.querySelector(':scope > span.material-symbols-outlined');
            const content = layout.querySelector(':scope > div');

            return icon?.textContent.trim() === "palette" && !!content;
        });
    }

    function buildCategoryButton(item) {
        const template = findCategoryTemplateButton();
        if (!template) return null;

        const btn = template.cloneNode(true);
        btn.removeAttribute("id");
        btn.dataset.aviaCategoryId = item.id;

        const layout = btn.querySelector(':scope > div');
        if (!layout) return null;

        const content = layout.querySelector(':scope > div');
        const label = content?.querySelector(':scope > div');

        if (label) label.textContent = item.name;

        const oldIcon = layout.querySelector(':scope > span.material-symbols-outlined');
        if (oldIcon) oldIcon.remove();

        if (item.icon) {
            const iconSpan = document.createElement("span");
            iconSpan.className = "material-symbols-outlined";

            const filled = item.icon.endsWith("_fill");
            const iconName = filled ? item.icon.slice(0, -5) : item.icon;

            iconSpan.textContent = iconName;
            iconSpan.style.cssText = "margin-right:8px;flex-shrink:0;display:block;font-variation-settings:'FILL' " + (filled ? "1" : "0") + ",'wght' 400,'GRAD' 0;font-size:20px;";

            layout.insertBefore(iconSpan, content);
        }

        btn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();

            try {
                item.onClick();
            } catch (err) {
                console.error("[AviaCategory]", err);
            }
        };

        return btn;
    }

    function getCategoryList() {
        const clone = document.getElementById('avia-cloned-settings');
        if (!clone) return null;

        return clone.querySelector(':scope > div');
    }

    function renderCategoryItems() {
        const list = getCategoryList();
        if (!list) return;

        for (const item of categoryRegisteredItems) {
            if (list.querySelector(`[data-avia-category-id="${item.id}"]`)) continue;

            const btn = buildCategoryButton(item);
            if (btn) list.appendChild(btn);
        }
    }

    window.AviaCategory = {
        register: function(item) {
            if (!item || typeof item !== "object") {
                console.error("[AviaCategory] register: item must be an object, got", typeof item);
                return;
            }

            if (typeof item.id !== "string" || !item.id.trim()) {
                console.error("[AviaCategory] register: item.id must be a non-empty string, got", item.id);
                return;
            }

            if (!item.name || typeof item.name !== "string") {
                console.error("[AviaCategory] register failed for id '%s': item.name must be a non-empty string, got", item.id, item.name);
                return;
            }

            if (typeof item.onClick !== "function") {
                console.error("[AviaCategory] register failed for id '%s': item.onClick must be a function, got", item.id, typeof item.onClick);
                return;
            }

            if (categoryRegisteredItems.some(i => i.id === item.id.trim())) {
                console.error("[AviaCategory] register: id '%s' is already registered", item.id.trim());
                return;
            }

            categoryRegisteredItems.push({
                id: item.id.trim(),
                name: item.name,
                onClick: item.onClick,
                icon: typeof item.icon === "string" && item.icon.trim() ? item.icon.trim() : null
            });

            renderCategoryItems();
        },

        unregister: function(item) {
            if (!item || typeof item.id !== "string" || !item.id.trim()) {
                console.error("[AviaCategory] unregister: item.id must be a non-empty string, got", item?.id);
                return;
            }

            const id = item.id.trim();
            const idx = categoryRegisteredItems.findIndex(i => i.id === id);

            if (idx === -1) {
                console.error("[AviaCategory] unregister: no item with id '%s' found", id);
                return;
            }

            categoryRegisteredItems.splice(idx, 1);

            const list = getCategoryList();
            if (list) {
                const el = list.querySelector(`[data-avia-category-id="${id}"]`);
                if (el) el.remove();
            }
        }
    };

    new MutationObserver(() => {
        inject();
        renderCategoryItems();
    }).observe(document.body, {
        childList: true,
        subtree: true
    });

    inject();
})();
