# Studio Nicolly Nascimento — site com agendamento e painel

## Rodar
Requer Node.js 22.13 ou superior. Sem `npm install` (zero dependências, banco SQLite embutido).

    ADMIN_PASSWORD="sua-senha-forte" node server.js

- Site: http://localhost:3000   |  Painel: http://localhost:3000/admin
- Sem `ADMIN_PASSWORD`, uma senha aleatória é gerada na 1ª execução e salva em `data/SENHA_ADMIN_INICIAL.txt` (apague depois de anotar).
- Porta: variável `PORT`. Em produção, rode atrás de HTTPS (Nginx/Caddy) e mantenha o processo com pm2 ou systemd.
- Dados: `data/studio.db`. Faça backup desse arquivo. Não é servido ao público.

## O que configurar no painel antes de divulgar
1. **Pagamentos**: nenhuma forma vem cadastrada (não foram informadas). Cadastre as aceitas; enquanto não houver, o agendamento segue com "a combinar".
2. **Durações dos setores 5 (Serviços adicionais) e 6 (Arte fixa)**: não foram informadas. Ficam visíveis na tabela, mas só liberam para agendar quando você definir a duração.
3. **Horários**: carga inicial segunda a sábado, 9h às 18h (o que já estava no site). Ajuste intervalo, antecedência mínima e limite de dias.
4. **Combinações**: só "Manutenção completa" × "Manutenção simples" vêm bloqueadas entre si. Ajuste em cada serviço.

## Regras já implementadas
- Fluxo: dados → serviços → data/horário → revisão → confirmação (sem conta, sem senha, sem dado de cartão).
- Horários oferecidos só quando a soma das durações cabe no expediente; conflito é revalidado no servidor ao salvar.
- Cada agendamento guarda nome, preço e duração da época: mudar o catálogo depois não altera os já feitos.
- Vinheta com botão de pular (também Esc/Enter), desligada automaticamente com "reduzir movimento".

## Fotos
As fotos de trabalhos foram trocadas pelas 7 enviadas (nicolly.jpg, a foto dela, não foi alterada). Para trocar de novo, substitua os arquivos em `public/img/`.
