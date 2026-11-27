const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const cron = require('node-cron');
const qrcode = require('qrcode-terminal');

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log('ESCANEIE O QR CODE ABAIXO:');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Conexao fechada, reconectando...', shouldReconnect);
      if (shouldReconnect) start();
    } else if (connection === 'open') {
      console.log('BOT CONECTADO! Pronto para abrir e fechar o grupo.');
    }
  });

  // FECHAR O GRUPO - Todo dia 22h (horario de Brasilia)
  cron.schedule('0 22 * * *', async () => {
    try {
      const groups = await sock.groupFetchAllParticipating();
      for (const id of Object.keys(groups)) {
        await sock.groupSettingUpdate(id, 'announcement');
        console.log('Grupo fechado: ' + id);
      }
    } catch (e) { console.log('Erro ao fechar:', e.message); }
  }, { timezone: 'America/Sao_Paulo' });

  // ABRIR O GRUPO - Todo dia 7h da manha
  cron.schedule('0 7 * * *', async () => {
    try {
      const groups = await sock.groupFetchAllParticipating();
      for (const id of Object.keys(groups)) {
        await sock.groupSettingUpdate(id, 'not_announcement');
        console.log('Grupo aberto: ' + id);
      }
    } catch (e) { console.log('Erro ao abrir:', e.message); }
  }, { timezone: 'America/Sao_Paulo' });

  console.log('Bot iniciado, aguardando QR Code...');
}

start();
