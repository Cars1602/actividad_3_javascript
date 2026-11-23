// La navegación funciona sin depender de las consultas a PostgreSQL.
(() => {
    const lista = document.querySelector('.tabs-admin[role="tablist"]');
    if (!lista) return;
    const pestañas = [...lista.querySelectorAll('[role="tab"]')];

    function activar(elegida, enfocar = false) {
        if (!pestañas.includes(elegida) || !document.getElementById(elegida.getAttribute('aria-controls'))) return;
        for (const pestaña of pestañas) {
            const seleccionada = pestaña === elegida;
            pestaña.setAttribute('aria-selected', String(seleccionada));
            pestaña.tabIndex = seleccionada ? 0 : -1;
            const panel = document.getElementById(pestaña.getAttribute('aria-controls'));
            if (panel) panel.hidden = !seleccionada;
        }
        if (enfocar) elegida.focus();
    }

    lista.addEventListener('click', event => {
        const pestaña = event.target.closest('[role="tab"]');
        if (pestaña) activar(pestaña);
    });
    lista.addEventListener('keydown', event => {
        const actual = pestañas.indexOf(document.activeElement);
        if (actual < 0) return;
        let siguiente;
        if (event.key === 'ArrowRight') siguiente = (actual + 1) % pestañas.length;
        else if (event.key === 'ArrowLeft') siguiente = (actual - 1 + pestañas.length) % pestañas.length;
        else if (event.key === 'Home') siguiente = 0;
        else if (event.key === 'End') siguiente = pestañas.length - 1;
        else return;
        event.preventDefault();
        activar(pestañas[siguiente], true);
    });
    activar(pestañas.find(pestaña => pestaña.getAttribute('aria-selected') === 'true') || pestañas[0]);
})();
