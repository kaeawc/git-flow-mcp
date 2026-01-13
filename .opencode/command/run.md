---
description: Workflow completo - análise, planejamento e implementação
argument-hint: [descrição da tarefa]
---

# Workflow Completo

**Solicitação:** $ARGUMENTS

## Workflow Obrigatório [run]

### 1. Análise (`neo4j-memory` e `memory`)
- Se houver solicitação de registro em memória, registre ANTES de iniciar qualquer outra atividade
- Consulte memória (search_memories, limit:3) c/ resumo conciso
- Consulte parte relevante do codebase. Utilize `!tree --gitignore`, `!git status` e `!git diff` p/ auxiliar
- Extraia: histórico, decisões, padrões, dependências
- Use `zen` e `spotlight` p/ análise aprofundada (estática + runtime)

### 2. Microplanejamento
- Decomponha em etapas logicamente bem delineadas c/ `taskmanager`
- Identifique dependências c/ outros componentes, partes e funcionalidades do projeto/sistema
- Identifique pontos de interferência c/ outros componentes, partes e funcionalidades do projeto/sistema

### 3. Arquitetura
- Analise arquitetura atual. Consulte `design-patterns` (descrição curta) e exemplos p/ referência, depois compare ambos c/ arquitetura do código-fonte existente
- **SE inadequada, inexistente, ineficiente, deficiente ou fora do padrão**:
  1. Consulte `design-patterns` (problemas + exemplos)
  2. Pesquise arquiteturas adequadas
  3. Estabeleça base
- Documente em `neo4j-memory` e `memory`

### 4. Implementação
- Siga arquitetura. Consulte `design-patterns` (problemas + exemplos)
- Seja cauteloso p/ não prejudicar ou danificar outras partes e funcionalidades do projeto/sistema que podem ser impactadas pela implementação conduzida
- **Use `git-flow` para gerenciar branches e commits**: `start-work`, `complete-feature`, `hotfix`, etc.
- Aplique SOLID, tipos estritos, validações
- Sanitização: dead code, unused imports. Consulte `knip`
- **Segurança em CADA linha**
- Registre cada sub-tarefa em `neo4j-memory` e `memory`

### 5. Testes (Obrigatório p/ Código)
1. Verifique existentes
    1.1. Testes **DEVEM SEMPRE** considerar aspectos como:
        1.1.1. Validação dos requisitos de sistema e da solicitação (utilize `zen` codereview, debug e `spotlight` p/ inspeção runtime). Cubra o máximo de testes que puder. Se preciso, gere novos testes mais COMPREENSIVOS
        1.1.2. Compatibilidade e validação técnica e tecnológica c/ código-fonte, pacotes, bibliotecas, etc.
        1.1.3. Alta coesão e baixo acoplamento
        1.1.4. Design Patterns (Padrões de Projeto) - `design-patterns`
        1.1.5. Melhores práticas e bons exemplos 
        1.1.6. **Segurança**: Teste com inputs maliciosos (CWE-78, CWE-22) usando `git-flow`
2. **SE testes forem insuficientes**:
   - Elabore/Construa uma suite de testes COMPREENSIVA, ABRANGENTE e PORMENORIZADA
   - Analise padrões. Limpe dead code, arquivos não referenciados, diretórios vazios, etc. Tenha cautela, portanto haja com parcimônia
   - Estabeleça bateria ampla
   - Sanitize c/ `knip`. Consulte `design-patterns`
3. Implemente:
   - Unitários (lógica isolada)
   - Integração (fluxos completos)
   - E2E c/ `playwright` (funcionalidades críticas)
   - Cobertura: 100%, SEMPRE

### 6. Validação (Obrigatório e Fundamental)
- Execute testes, verifique cobertura
- Execute build: 'npm run build'
- Corrija **TODOS** os erros de build
- Analise falhas, warnings, depreciações (deprecation e obsolescência)
- **JAMAIS** passe, **DESABILITE** ou **IGNORE** linhas, eslint ou erros de lint! Corrija **TODOS** sem ignorá-los e sem desabilitar linhas ou eslint. Porém, SEMPRE analisando e, se necessário, modificando o contexto do código-fonte p/ evitar impactos em outras partes importantes
- **JAMAIS** use `any`/`unknown`. Remova TODOS os tipos `any` e `unknown` que encontrar mas, semelhante à instrução anterior, SEMPRE analise e, se necessário, modifique o contexto do código-fonte p/ evitar impactos em outras partes importantes do projeto 
**SEMPRE** remova 100% dos warnings!

### 7. Refatoração (Apenas Se Falhas)
**SE E SOMENTE SE** falhar:
1. Ative ultrathink/thinkdeep
2. **OBRIGATÓRIO** consulte `design-patterns`: bugs, refatoração, anti-patterns
3. Analise causa raiz c/ `zen:debug` e `spotlight` p/ inspeção runtime (lógica, integração, race conditions, estado). Utilize `!tree --gitignore`, `!git status` e `!git diff` p/ auxiliar
4. Refatore (Etapa 4), documente, retorne à Etapa 6
5. Máx 3 iterações - se falhar, documente e peça revisão

### 8. Performance
- Complexidade (Big O), memória, I/O, queries (N+1), bundle. Use `spotlight` p/ métricas de runtime
- Consulte `design-patterns` p/ otimizações

### 9. Ambiente
- Padrão: desenvolvimento
- Verifique configs em `neo4j-memory` e `memory`
- Configure env vars, valide dependências
- **Git Flow**: Inicie com `git-flow start-work` e finalize com `git-flow complete-feature`

### 10. Documentação
- README, JSDoc/TSDoc, docs técnicas, diagramas, changelog

### 11. Registro (`neo4j-memory` e `memory`) - Executado de maneira alternada entre tarefas do `taskmanager`
**SEMPRE** registre: decisões, justificativas, padrões, dependências, problemas, soluções, refatorações, testes, próximos passos

**SEMPRE** organize registros logicamente, conectados entre si e com registros relacionados pré-existentes. Dedique esforço adicional nesta atividade 

**SEMPRE** registre **ANTES** e **DEPOIS** de sub-tarefas. Mantenha fluxo contínuo

**SEMPRE ALTERNE** consultas ou ajuste termos/limites se insuficiente

**SEMPRE** distribua parte dos dados em `neo4j-memory` e outra parte em `memory`. NÃO HÁ necessidade de redundância e replicação dos dados. Os dados em `memory` DEVEM OBRIGATORIAMENTE ser DIFERENTES dos dados constando em `neo4j-memory`

## Princípios

**Segurança:** Validação (client+server) | Sanitização | Auth/Authz | Anti-injeção | Secrets | Rate limit | Logs

**Boas Práticas:** SOLID | DRY | KISS | YAGNI | Alta coesão/baixo acoplamento | Separação | DI | Erros | Logging

**Agilidade:** Use múltiplos agentes **SIMULTANEAMENTE** quando necessário

## MCPs
- **git-flow** - Operações seguras de git: start-work, complete-feature, hotfix, etc (LOCAL)
- **neo4j-memory** - Contexto, decisões, progresso, lembretes, etc
- **memory** - Contexto, decisões, progresso, lembretes, etc 
- **taskmanager** - Gerenciamento tarefas
- **shadcn-ui** - Framework shadcn/ui
- **knip** - Limpa dependências/exports/arquivos não usados
- **radix-mcp-server** - Radix UI
- **zen** - Múltiplos agentes, pensamento profundo
- **design-patterns** - Padrões arquiteturais, testes
- **spotlight** - Dados de tempo de execução (runtime) p/ depuração e análise

**Boas práticas:** Contexto conciso, ajuste maxResults/limit, indique programmingLanguage, registre em `neo4j-memory` e `memory` (SEMPRE de maneira plenamente estruturada, e altamente, e OBRIGATORIAMENTE conectada com informações pré-existentes)

---

**INÍCIO DA EXECUÇÃO**
**PRESERVE Workflow ao COMPACTAR contexto ou ao encontrar [run]**
