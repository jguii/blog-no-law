import { describe, expect, it } from 'vitest';
import {
  HANDLE_PATTERN,
  avatarUrl,
  discordIdSchema,
  handleSchema,
  nomeExibido,
  normalizarHandle,
} from './perfil.js';

const DISCORD_ID = '777000111222333444';
const GUILD_ID = '123456789012345678';
const HASH = 'a'.repeat(32);
const OUTRO_HASH = '0123456789abcdef0123456789abcdef';

describe('handleSchema e HANDLE_PATTERN', () => {
  it('o padrão é o mesmo do CHECK do banco', () => {
    expect(HANDLE_PATTERN).toBe('^[a-z0-9_.]{2,32}$');
  });

  it.each(['zeca', 'zeca.silva', 'a_b', 'u777000111222333444', 'ab', 'a'.repeat(32)])(
    'aceita %s',
    (handle) => {
      expect(handleSchema.safeParse(handle).success).toBe(true);
    },
  );

  it.each(['a', 'Zeca', 'zé', 'zeca silva', 'zeca-silva', 'a'.repeat(33), ''])(
    'recusa %j',
    (handle) => {
      expect(handleSchema.safeParse(handle).success).toBe(false);
    },
  );
});

describe('discordIdSchema', () => {
  it.each(['12345678901234567', DISCORD_ID, '12345678901234567890'])('aceita %s', (id) => {
    expect(discordIdSchema.safeParse(id).success).toBe(true);
  });

  it.each(['abc', '1234567890123456', '123456789012345678901', '1234567890123456a', ''])(
    'recusa %j',
    (id) => {
      expect(discordIdSchema.safeParse(id).success).toBe(false);
    },
  );
});

describe('normalizarHandle', () => {
  it('põe o username em minúsculas', () => {
    expect(normalizarHandle('Zeca.Silva', DISCORD_ID)).toBe('zeca.silva');
  });

  it.each([
    ['com acento', 'zé'],
    ['curto demais', 'x'],
    ['com espaço', 'zeca silva'],
    ['ausente', undefined],
    ['vazio', ''],
    ['longo demais', 'a'.repeat(33)],
  ])('cai no u<discordId> quando o username é %s', (_nome, username) => {
    expect(normalizarHandle(username, DISCORD_ID)).toBe(`u${DISCORD_ID}`);
  });

  it('o handle gerado sempre cumpre o padrão do banco', () => {
    for (const username of ['Zeca.Silva', 'zé', 'x', undefined, 'a'.repeat(40)]) {
      expect(handleSchema.safeParse(normalizarHandle(username, DISCORD_ID)).success).toBe(true);
    }
  });
});

describe('nomeExibido (D-17)', () => {
  const base = { discordId: DISCORD_ID };

  it('prefere o apelido no servidor do clã', () => {
    expect(nomeExibido({ ...base, nick: 'Zeca', globalName: 'Zeca G', username: 'zeca' })).toBe(
      'Zeca',
    );
  });

  it('sem apelido, usa o nome global', () => {
    expect(nomeExibido({ ...base, globalName: 'Zeca G', username: 'zeca' })).toBe('Zeca G');
  });

  it('sem nome global, usa o username', () => {
    expect(nomeExibido({ ...base, username: 'zeca' })).toBe('zeca');
  });

  it('sem nada, usa u<discordId>', () => {
    expect(nomeExibido(base)).toBe(`u${DISCORD_ID}`);
  });

  it('remove espaços das pontas e pula texto vazio ou só de espaços', () => {
    expect(nomeExibido({ ...base, nick: '   ', globalName: '  Zeca G  ', username: 'zeca' })).toBe(
      'Zeca G',
    );
    expect(nomeExibido({ ...base, nick: '', globalName: null, username: ' zeca ' })).toBe('zeca');
  });

  it('corta em 100 caracteres', () => {
    expect(nomeExibido({ ...base, nick: 'a'.repeat(150) })).toBe('a'.repeat(100));
  });

  it('não corta no meio de um caractere fora do plano básico', () => {
    const nome = nomeExibido({ ...base, nick: '😀'.repeat(150) });
    expect(Array.from(nome)).toHaveLength(100);
  });
});

describe('avatarUrl', () => {
  const guild = { discordId: DISCORD_ID, guildId: GUILD_ID };

  it('usa o avatar do servidor quando existe', () => {
    expect(avatarUrl({ ...guild, avatarServidor: HASH, avatarGlobal: OUTRO_HASH })).toBe(
      `https://cdn.discordapp.com/guilds/${GUILD_ID}/users/${DISCORD_ID}/avatars/${HASH}.png?size=256`,
    );
  });

  it('sem avatar do servidor, usa o global', () => {
    expect(avatarUrl({ ...guild, avatarGlobal: OUTRO_HASH })).toBe(
      `https://cdn.discordapp.com/avatars/${DISCORD_ID}/${OUTRO_HASH}.png?size=256`,
    );
  });

  it('aceita hash de avatar animado (prefixo a_)', () => {
    expect(avatarUrl({ ...guild, avatarGlobal: `a_${OUTRO_HASH}` })).toBe(
      `https://cdn.discordapp.com/avatars/${DISCORD_ID}/a_${OUTRO_HASH}.png?size=256`,
    );
  });

  it('sem nenhum, usa o avatar padrão pelo índice (id >> 22) % 6', () => {
    const indice = (BigInt(DISCORD_ID) >> 22n) % 6n;
    expect(avatarUrl(guild)).toBe(`https://cdn.discordapp.com/embed/avatars/${indice}.png`);
  });

  it.each(['../../x', 'ZZZ', 'a'.repeat(31), `${HASH}.png?x=1`, ''])(
    'ignora hash fora do formato (%j) e cai no próximo',
    (hash) => {
      const indice = (BigInt(DISCORD_ID) >> 22n) % 6n;
      expect(avatarUrl({ ...guild, avatarServidor: hash, avatarGlobal: hash })).toBe(
        `https://cdn.discordapp.com/embed/avatars/${indice}.png`,
      );
    },
  );

  it('hash do servidor inválido cai no global válido', () => {
    expect(avatarUrl({ ...guild, avatarServidor: 'ruim', avatarGlobal: OUTRO_HASH })).toBe(
      `https://cdn.discordapp.com/avatars/${DISCORD_ID}/${OUTRO_HASH}.png?size=256`,
    );
  });
});
