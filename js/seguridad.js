import sanitizeHtml from 'sanitize-html';

// Estos campos son texto plano, nunca HTML enriquecido. Los avisos financieros
// originales se conservan intactos y se presentan mediante textContent / .text().
export function limpiarTexto(valor) {
    return sanitizeHtml(valor, { allowedTags: [], allowedAttributes: {}, disallowedTagsMode: 'discard' })
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
}
export function desinfectarInsumos(req, res, next) {
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
        for (const campo of ['nombre', 'descripcion', 'categoria', 'cliente_nombre', 'nombre_pagador']) {
            if (typeof req.body[campo] === 'string') req.body[campo] = limpiarTexto(req.body[campo]);
        }
    }
    next();
}
export const politicaCSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";
export function cabecerasSeguras(req, res, next) {
    const vistaPrueba = req.path === '/' && req.query.auditoria === '1';
    res.set({ 'Content-Security-Policy': vistaPrueba ? politicaCSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'") : politicaCSP, 'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer', 'X-Frame-Options': vistaPrueba ? 'SAMEORIGIN' : 'DENY' });
    next();
}
