import { z } from 'zod';

// Modo jitless: o Zod 4 deixa de testar `new Function`. Sem isso, a CSP do site (sem 'unsafe-eval')
// registra uma violação `script-src eval` em toda página que valida dados no navegador.
// Todo módulo do pacote importa o `z` daqui, para a configuração valer antes do primeiro parse.
z.config({ jitless: true });

export { z };
