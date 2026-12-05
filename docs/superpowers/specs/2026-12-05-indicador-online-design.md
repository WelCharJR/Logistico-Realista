# Indicação constante de online/offline — design curto

Data: 2026-12-05 · Aprovado pelo Wel ("perfeito pode começar")

**Por quê:** a internet no local de trabalho é instável. Quem usa precisa bater o olho e saber se está ligado ao sistema (nuvem) ou trabalhando só no aparelho.

**Metas**
- **Celular:** o chip do hangar mostra **sempre** uma palavra curta ao lado do ponto colorido:
  - verde: "Online";
  - amarelo: "Offline · N", ou só "Offline" quando não há nada guardado;
  - azul: "Enviando…";
  - vermelho: "Conflito".
  
  O nome do hangar encolhe (reticências) para caber. A frase completa continua no topo da lista do chip e no `aria-label`.
- **PC:** a barra de cima usa as mesmas palavras, com o mesmo ponto colorido no lugar do ícone de nuvem:
  - "Online";
  - "Offline · N guardadas", "Offline · 1 guardada" ou "Offline";
  - "Enviando…";
  - "Conflito: backup baixado".
  
  O texto não pode ficar cortado.
- Sem nuvem configurada, nada muda: no PC continua "Salvo · hora" e no celular não aparece indicador.

**Fora:** faixa só quando offline (descartada por não ser constante) e qualquer mudança no topo do celular, que continua só com a busca e o Ver | Editar.

**Abordagens:**
- **Escolhida:** palavra dentro do chip e mesma palavra no PC.
- **Descartada:** faixa no topo quando offline, porque não é constante.

**Como:** `domain/cloud/syncLabel.js` passa a devolver também `short` (chip) e `bar` (PC). O PC recebe `cloud.sync` (que já existe) em vez de só `status`. As cores vêm dos tokens `--green`, `--blue`, `--yellow` e `--red`.
