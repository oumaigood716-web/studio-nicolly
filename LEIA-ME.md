# Studio Nicolly Nascimento — site com agendamento e painel

## Rodar
Requer Node.js 22.13 ou superior. Sem `npm install` (zero dependências, banco SQLite embutido).

    node server.js

- Site: http://localhost:3000   |  Painel: http://localhost:3000/admin (também há o link "Área da profissional" no rodapé do site)
- **Login do painel:** e-mail `studionicollynst@hotmail.com`, senha `studiocolly0111*`
  (para trocar, rode com `ADMIN_EMAIL` e `ADMIN_PASSWORD` definidos).
- O painel e o agendamento precisam do servidor Node rodando: não funcionam em hospedagem estática (só HTML).
- Porta: variável `PORT`. Em produção use HTTPS (Nginx/Caddy) e mantenha o processo com pm2 ou systemd.
- Dados: `data/studio.db`. Faça backup desse arquivo.

## Painel
- **Agenda:** agendamentos, WhatsApp da cliente, cancelar.
- **Bloqueios:** bloqueie um horário ou o dia inteiro; some do site na hora.
- **Serviços e setores:** preços, durações, descrições, ativar/desativar, serviços que não combinam.
- **Pagamentos:** formas oferecidas à cliente (vêm Pix, cartão de crédito, cartão de débito e dinheiro; edite à vontade).
- **Horários:** expediente por dia, intervalo, antecedência mínima e limite de dias.

## Regras
- Agendamento: dados (nome, WhatsApp, como vai pagar, observações) → serviços → data/horário → revisão → confirmação.
- Serviços sem duração informada (setores 5 e 6) não somam tempo: a cliente escolhe junto de um serviço principal.
- Cada agendamento guarda preço e duração da época; mudar o catálogo não altera os já feitos.
