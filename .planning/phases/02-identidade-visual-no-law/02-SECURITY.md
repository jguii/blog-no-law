---
phase: "02"
slug: "identidade-visual-no-law"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-11-28"
---

# Phase 02 — Security

> Contrato de segurança da fase: registro de ameaças, riscos aceitos e trilha de auditoria.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| `localStorage` → script do `<head>` | A escolha de tema salva no navegador vira atributo `data-theme` antes da primeira pintura | string controlável pelo visitante (baixa sensibilidade) |
| autor → `lib/conteudo.ts` | Texto colado do Discord entra no repositório público e depois nas páginas | texto institucional público |
| registro npm / shadcn → repositório | Pacotes da D-23 e código-fonte copiado do registro do shadcn | código de terceiros |
| navegador → web (CSP, cabeçalhos) | Toda resposta do web leva CSP v1, `nosniff`, `X-Frame-Options` e `Referrer-Policy` | HTML/JS servido |
| web → API (`/status`) | O SSR do `/status` chama a API com timeout | versão, commit e estado do banco (públicos) |
| branch da fase → `main` → produção | Merge protegido por ruleset e `ci-ok`, deploy automático | código de produção |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-02-01 | Tampering | `lib/theme.ts` + script do head | medium | mitigate | Igualdade exata com `light` (`theme.ts:11-13`); testes com valores hostis (`theme.test.ts:23,48-68`) | closed |
| T-02-02 | Tampering (XSS) | `app/layout.tsx` script inline | high | mitigate | Script constante como texto filho (`layout.tsx:26`); `theme.test.ts:75-78` reprova `</script` e `<` | closed |
| T-02-SC | Tampering | instalação npm D-23 (02-01) | high | mitigate | Só os 7 pacotes aprovados, versões exatas; `allowBuilds` inalterado; CI `--frozen-lockfile` | closed |
| T-02-SC | Tampering | instalação npm (02-02..02-14) | low | accept | Nenhum desses planos instala pacote (ver Accepted Risks) | closed |
| T-02-03 | Information disclosure | `lib/fonts.ts` | low | mitigate | Fontes auto-hospedadas por `next/font`; CSP `font-src 'self'` | closed |
| T-02-04 | Information disclosure | `lib/conteudo.ts` | medium | mitigate | `conteudo.test.ts:20-33,128` reprova e-mail, telefone, menção e convite | closed |
| T-02-05 | Tampering (XSS) | texto colado do Discord | medium | mitigate | `conteudo.test.ts:26-28` reprova `<`, `http`, `www.`; render só como texto JSX | closed |
| T-02-06 | Repudiation | `PRIVACIDADE` | low | mitigate | `conteudo.test.ts:24-25,99-115` (sem afirmação inexata; registros e terceiros declarados) | closed |
| T-02-07 | Information disclosure | `app/global-error.tsx` | medium | mitigate | Não renderiza `error`; teste com mensagem sentinela (`global-error.test.tsx:76-84`) | closed |
| T-02-08 | Tampering | código do registro shadcn | medium | mitigate | `components.json` sem `registries`; `ui/*.tsx` só com cva/utils; sem pacotes vetados | closed |
| T-02-09 | Information disclosure | `scripts/brand/images.mjs` | low | mitigate | Sem `withMetadata`/`keep*`; `images.test.mjs` exige `exif` ausente; imagens versionadas sem EXIF/XMP | closed |
| T-02-10 | Spoofing | `lib/site.ts` metadataBase | low | mitigate | Só aceita `https:` (`site.ts:16-26`; `site.test.ts`) | closed |
| T-02-11 | Tampering (XSS) | `app/icon.svg` | medium | mitigate | `icons.test.mjs:92-100` reprova `<text`, `<script`, `href`, `xlink` | closed |
| T-02-12 | Tampering (XSS) | `components/ornaments/*` | medium | mitigate | SVG em JSX, só `url(#id)` interno; `react/no-danger` e allowlist de raw HTML vazia | closed |
| T-02-13 | Spoofing | links do header e do painel | low | accept | Só destinos internos via `next/link` (ver Accepted Risks) | closed |
| T-02-14 | Tampering (XSS) | sobre/regras/privacidade | medium | mitigate | Só filhos de texto JSX; `check:raw-html` = `RAW_HTML_OK` | closed |
| T-02-15 | Repudiation | texto da Privacidade | low | accept | Texto revisado pelo autor e travado por teste (ver Accepted Risks) | closed |
| T-02-16 | Information disclosure | `app/status/page.tsx` | low | accept | Dados públicos desde a Fase 1; noindex + `X-Robots-Tag` | closed |
| T-02-17 | Denial of service | SSR do `/status` | medium | mitigate | `lib/api.ts` timeout de 5000 ms e nunca lança; capa estática sem API; `status.int-spec.ts:112-135` | closed |
| T-02-18 | Tampering | `searchParams.detail` | low | mitigate | Comparação estrita `=== 'full'` (`status/page.tsx:22`); `status.int-spec.ts:91-107` | closed |
| T-02-19 | Spoofing (clickjacking) | todas as rotas | medium | mitigate | `frame-ancestors 'none'` + `X-Frame-Options: DENY` (`security-headers.ts`); contrato e E2E | closed |
| T-02-20 | Tampering (XSS) | `script-src` da CSP | high | mitigate | `object-src 'none'`, `base-uri`, `form-action`, sem `*`; resíduo `'unsafe-inline'` registrado como BLOQUEANTE da Fase 4 (`STATE.md`) | closed |
| T-02-21 | Information disclosure | connect/img/font-src | low | mitigate | Só a origem do DSN do Sentry, nunca a chave (teste) | closed |
| T-02-22 | Information disclosure | indexação de `/kit` e `/status` | low | mitigate | `robots` noindex + `X-Robots-Tag` testado | closed |
| T-02-23 | Tampering | merge na `main` | high | mitigate | Ruleset `main-protegida` (PR, `ci-ok`, non_fast_forward, sem bypass); merge `69906f2` com 2 pais | closed |
| T-02-24 | Information disclosure | `verify-remote-web.sh`, PR, logs | low | mitigate | Corpo das respostas vai para arquivo; sem `set -x`; teste garante saída sem corpo | closed |
| T-02-25 | Repudiation | deploy de produção | low | mitigate | `02-09-SUMMARY.md` registra SHA, runs, `COMMIT_LIVE` e `REMOTE_WEB_OK` | closed |
| T-02-26 | Denial of service | produção depois do merge | medium | mitigate | Runbook com Promote/Instant Rollback (`docs/runbooks/deploy.md`); `apps/api` sem diff | closed |
| T-02-27 | Information disclosure | `app/globals.css` | low | mitigate | `contrast.test.ts` reprova `url()` externo; CSP `img-src`/`font-src` como 2ª barreira | closed |
| T-02-28 | Spoofing | links da marca e do rodapé | low | accept | Só destinos internos, sem `_blank` (teste em `layout.test.tsx`) | closed |
| T-02-29 | Tampering (XSS) | `icons.tsx`, `mobile-menu.tsx` | medium | mitigate | SVG em JSX; menu só com `aria-expanded`/`hidden`, sem URL nem storage | closed |
| T-02-30 | Denial of service | pétalas e brilho do emblema | low | mitigate | Só `transform`/`opacity`, `pointer-events: none`, reduced-motion; 3 pétalas no celular | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-02-01 | T-02-SC (02-02..02-14) | Nenhum desses planos instala pacote; o `sharp` dos scripts de marca já foi aprovado na D-23, é devDependency sem script de instalação e não roda no build da Vercel | planos 02-02..02-14 (autor via D-23) | 2026-11-28 |
| AR-02-02 | T-02-13 | O menu só tem destinos internos por `next/link`; sem link externo, não há `target="_blank"` a isolar | plano 02-05 | 2026-11-28 |
| AR-02-03 | T-02-15 | Texto da Privacidade revisado pelo autor e travado por teste; cresce na Fase 3 com o login | plano 02-06 | 2026-11-28 |
| AR-02-04 | T-02-16 | Versão, commit e latência são públicos desde a Fase 1; `/status` fora do menu e com noindex | plano 02-07 | 2026-11-28 |
| AR-02-05 | T-02-28 | Marca e rodapé só com destinos internos, sem `_blank`, garantido por teste | plano 02-11 | 2026-11-28 |
| AR-02-06 | T-02-20 (resíduo) | `'unsafe-inline'` em `script-src` até a Fase 4 (sem conteúdo de usuário nesta fase); registrado em STATE.md como BLOQUEANTE antes de aceitar conteúdo de usuário (02-REVIEW WR-02) | plano 02-08 + orquestrador | 2026-11-28 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-11-28 | 32 | 32 | 0 | gsd-security-auditor (ASVS 1, block_on high) — rodou 245 testes Vitest, 35 `node --test`, `check:raw-html`, ESLint e leu o ruleset da `main` |

Observações não bloqueantes do auditor:
- O gate de build do T-02-03 e o grep de métodos do T-02-09 eram verificações do plano, não gates permanentes da CI; as barreiras que ficam são `font-src 'self'` (contrato + E2E) e a asserção de `exif` em `images.test.mjs`.
- O T-02-08 não tem teste automático contra registro de terceiros; a evidência é o diff da fase e o `components.json`.
- O resíduo do T-02-20 não tem teste que falhe quando chegar conteúdo de usuário; hoje a proteção é a dívida bloqueante no STATE.md.
- IN-01 e IN-05 da 02-REVIEW (endurecimento do `verify-remote-web.sh` e do runbook) seguem adiados, sem relação com mitigação declarada.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-11-28
