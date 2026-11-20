# Wordtrail — melhorias

## Feito

- Supabase é a fonte única dos dados da conta; não há escrita offline nem fila persistida no navegador.
- Uma ação grava diretamente no servidor. Mudanças relacionadas são aplicadas numa única transação e a tela só confirma depois da resposta.
- Escritas simultâneas usam a regra comum de última gravação recebida pelo servidor; não existe bloqueio por versão nem fluxo de recarga por conflito.
- Snapshot legado só é importado depois de uma escolha explícita, porque pode conter itens que a pessoa apagou.
- Regras principais de identidade e mudanças dos registros têm testes unitários; a suíte atual tem 14 testes.
- A migration `20261119100000_simplify_wordtrail_writes` foi aplicada ao Supabase de produção e registrada no histórico. As funções de escrita foram verificadas: `authenticated` pode executá-las; `anon` não.

## Próximas melhorias

1. Executar `supabase/tests/club_security.test.sql` num banco de desenvolvimento com Supabase CLI e revisar os resultados de RLS para admin, membro e pessoa fora do clube.
2. Adicionar testes de falhas e timeout nas rotas de dicionário e prática.
3. Revisar o importador legado com dados de teste representativos, especialmente definições repetidas e sessões incompletas; nunca importar automaticamente.
4. Fazer uma revisão de uso real em celular para clubes, modais longos e formulários de sessão; ajustar qualquer overflow ou ação difícil de alcançar.
5. Continuar removendo código antigo apenas depois de confirmar que não tem referências ativas.

## Produto e experiência

### Antes de um piloto com clientes

- **Primeira sessão guiada:** levar a pessoa de escolher um livro até registrar a primeira leitura e pesquisar uma palavra, com passos curtos e opção de pular. Hoje as funções existem, mas alguém novo pode não descobrir a sequência de valor sozinho.
- **Fechar o ciclo do vocabulário:** deixar visível o que acontece depois de salvar uma definição: quando a palavra fica pronta para revisão, como iniciar o reforço e como entender o resultado. Os números do vocabulário precisam ter rótulos e explicações que façam sentido sem conhecer o sistema de repetição espaçada.
- **Estados vazios com próximo passo:** em livros, vocabulário, leitura e clubes, cada tela vazia deve explicar em uma frase o benefício e oferecer a ação mais útil ali mesmo.
- **Ajuda e feedback:** incluir um caminho claro para relatar problema ou enviar sugestão e informar onde a pessoa recebe resposta. Em um piloto, pode ser contato direto com a equipe.
- **Revisão acompanhada de celular:** validar as tarefas completas — cadastrar livro, iniciar/encerrar leitura, estudar palavras e usar clube — em telas pequenas, com foco em alvos de toque, teclado, rolagem de modais e retorno após erro do servidor.

### Antes de venda em autosserviço

- **Apresentação e preço claros:** página que explica para quem é o Wordtrail, o que a assinatura inclui, preço, limites e cancelamento antes do cadastro ou pagamento.
- **Privacidade e controle da conta:** política de privacidade, exclusão da conta e explicação simples de quais dados são salvos. Exportação dos próprios dados é recomendável para confiança e portabilidade.
- **Ativação e suporte operáveis:** recuperação de acesso, cobrança e cancelamento confiáveis, canal de suporte com prazo esperado e uma forma de diagnosticar falhas sem pedir que o cliente abra o console.

**Leitura de prontidão:** com as premissas de que as funções atuais estão corretas, o produto já pode ser mostrado e testado num piloto pequeno com acompanhamento humano. Eu ainda não o chamaria de pronto para venda aberta em autosserviço: primeiro fecharia o onboarding, a clareza do ciclo de aprendizagem, suporte/feedback e as partes comerciais e de privacidade. Isso é um limite de prontidão de produto, além das validações técnicas ainda pendentes acima.

## Regra para dados

Uma operação só aparece como concluída quando o Supabase confirma a gravação. Se o servidor falhar, a tela mostra erro e mantém os dados exibidos sem confirmar mudanças locais. Não recuperar automaticamente snapshots antigos nem dados apagados.
