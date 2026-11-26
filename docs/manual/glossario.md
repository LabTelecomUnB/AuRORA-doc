# Glossário

| Termo | Significado no AuRORA |
| --- | --- |
| **Azimute (AZ)** | Direção horizontal do apontamento. O norte corresponde a 0°, leste a 90°, sul a 180° e oeste a 270°. O movimento respeita os limites configurados para a antena. |
| **Elevação (EL)** | Ângulo do apontamento acima do horizonte. 0° corresponde ao horizonte e 90° ao ponto acima da estação. |
| **Apontamento** | Direção da antena, expressa por azimute e elevação. |
| **Posição atual** | Posição informada pela leitura do controlador. Depende da referência de posição e da calibração do equipamento. |
| **Posição desejada** | Alvo de posição informado ao controlador. Durante o movimento pode diferir da posição atual. |
| **Movimento absoluto** | Solicitação de uma posição final para os eixos selecionados. |
| **Movimento incremental** | Solicitação de um deslocamento a partir da posição atual. O sinal indica o sentido do incremento. |
| **Passagem** | Intervalo em que um satélite passa pelo céu observado da localização da antena, conforme os critérios da previsão. |
| **AOS / LOS** | Início e fim da janela de visibilidade da passagem. |
| **Culminação / elevação máxima** | Momento e valor do ponto mais alto da passagem no céu da estação. |
| **Trajetória** | Sequência de posições de apontamento associadas a horários ao longo de uma passagem. |
| **Rastreamento** | Operação em que a antena acompanha a trajetória de um satélite durante uma passagem. |
| **Janela** | Intervalo entre início e fim de uma passagem ou sessão. |
| **Preparação** | Etapa anterior à passagem em que o sistema verifica as condições e prepara a antena para executar a trajetória. |
| **Skyplot** | Gráfico do céu que representa o azimute e a elevação da passagem vistos pela antena. |
| **Dados orbitais / GP** | Informações sobre a órbita do satélite utilizadas para calcular seu apontamento e suas passagens. |
| **Época orbital / Efeméride** | Referência temporal dos dados orbitais usados no cálculo. É diferente do instante em que os dados foram obtidos. |
| **NORAD** | Número de catálogo que identifica um objeto espacial. Use-o para distinguir objetos com nomes semelhantes. |
| **CelesTrak** | Provedor consultado pelo AuRORA para o catálogo e os dados orbitais. |
| **LEO / MEO / GEO** | Classificações de órbita: baixa, média e geoestacionária. |
| **Telemetria** | Leituras recebidas do controlador, como posição, velocidade, estado dos motores e falhas. |
| **Controlador** | Equipamento eletrônico que recebe comandos e informa o estado da antena. |
| **Endereço do controlador** | Identificador numérico do equipamento no barramento de comunicação. |
| **Driver do motor** | Circuito responsável pelo acionamento do motor de um eixo. |
| **Fim de curso** | Sensor que indica um limite de deslocamento mecânico. |
| **Calibração de posição** | Ajuste da referência do controlador para a posição real observada. A calibração não movimenta a antena. |
| **Relógio do controlador / RTC** | Referência de data e hora do equipamento, necessária para executar os pontos da trajetória nos instantes corretos. |
| **Buffer de trajetória** | Espaço do controlador que armazena os pontos de apontamento a executar. |
| **Bloqueio** | Restrição administrativa de uso. O monitoramento permanece disponível e o desbloqueio depende de administrador. |
| **Falha** | Condição anormal identificada na operação ou nas leituras do equipamento. |
| **Auditoria** | Registro das ações e tentativas, com responsável, horário, alvo e resultado. |

Para aplicar esses conceitos, consulte [Controle manual](controle.md), [Satélites e previsão de passagens](satelites.md) e [Rastreamentos](rastreamentos.md).
