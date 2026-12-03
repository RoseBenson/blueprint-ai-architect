/** Example products by kind of part. Products change quickly, so treat this as a starting list to check, not a recommendation. */
export const VENDORS_REVIEWED = "3 December 2026";

/** Shown with the list. Many entries were not individually re-checked, so the list is a prompt for your own research. */
export const VENDORS_NOTE = "Names, owners, licences and hosting options were checked against public sources on the review date for many entries but not all. Products are often renamed, acquired or relicensed. Confirm each one yourself before relying on it.";

/** where: a = public cloud service, p = private or in-your-cloud deployment, o = can run on your own hardware. */
export interface Product { name: string; kind: "managed" | "cloud platform" | "open source" | "source available"; where: string; note: string; /** Something recently changed, or a limit on the hosting options. */ caveat?: string }
export interface Category { part: string; label: string; products: Product[] }

const P = (name: string, kind: Product["kind"], where: string, note: string, caveat?: string): Product => (caveat ? { name, kind, where, note, caveat } : { name, kind, where, note });

export const VENDOR_CATEGORIES: Category[] = [
  { part: "llm", label: "Language models", products: [
    P("Anthropic Claude", "managed", "a", "Hosted API, also available through major cloud platforms"),
    P("OpenAI GPT models", "managed", "a", "Hosted API, also through Azure"),
    P("Google Gemini", "managed", "a", "Hosted API and Vertex AI"),
    P("Amazon Bedrock", "cloud platform", "ap", "Several providers behind one cloud service with private connectivity"),
    P("Microsoft Foundry (including Azure OpenAI models)", "cloud platform", "ap", "Models inside your Azure tenancy", "Renamed from Azure AI Foundry in late 2025. Check current product names."),
    P("Google Vertex AI", "cloud platform", "ap", "Models inside your Google Cloud project"),
    P("Llama, Mistral or Qwen (open weights)", "open source", "apo", "Run on your own hardware, with more effort to operate"),
  ] },
  { part: "llm-small", label: "Small fast models", products: [
    P("Claude Haiku-class models", "managed", "a", "Low cost and latency for narrow tasks"),
    P("Gemini Flash-class models", "managed", "a", "Fast, inexpensive hosted option"),
    P("GPT mini-class models", "managed", "a", "Small hosted models"),
    P("Small open-weights models (for example Llama or Mistral small)", "open source", "apo", "Cheap to self-host on modest GPUs"),
  ] },
  { part: "router", label: "Model chooser and gateway", products: [
    P("LiteLLM", "open source", "apo", "One interface across many model providers", "Core is open source; an enterprise directory is under a commercial licence."),
    P("Portkey", "managed", "a", "Gateway with routing, caching and observability", "Reported as acquired by Palo Alto Networks in 2026, and its gateway was reported as open-sourced. Check ownership and licence."),
    P("OpenRouter", "managed", "a", "Single API across many hosted models"),
    P("Cloud provider routing (Bedrock, Microsoft Foundry, Vertex)", "cloud platform", "ap", "Built into the platform you already use"),
  ] },
  { part: "embed", label: "Embedding models", products: [
    P("Hosted embedding APIs (Cohere, OpenAI, Google, Voyage)", "managed", "a", "Simplest start"),
    P("Cloud platform embedding models", "cloud platform", "ap", "Keeps data in your cloud boundary"),
    P("BGE, E5 or Nomic embeddings", "open source", "apo", "Self-hostable, no per-call fees"),
  ] },
  { part: "vector-db", label: "Meaning search index", products: [
    P("PostgreSQL with pgvector", "open source", "apo", "Good first choice if you already run Postgres"),
    P("Pinecone", "managed", "ap", "Fully managed vector service", "A bring-your-own-cloud option is documented but was described as preview. Check availability."),
    P("Weaviate or Qdrant", "open source", "apo", "Self-host or use their managed cloud"),
    P("Milvus", "open source", "apo", "Built for very large collections"),
    P("Azure AI Search or OpenSearch", "cloud platform", "ap", "Combined keyword and vector search inside your cloud"),
  ] },
  { part: "search-index", label: "Keyword search", products: [
    P("OpenSearch or Elasticsearch", "open source", "apo", "Standard choice for keyword and filtered search"),
    P("Azure AI Search", "cloud platform", "ap", "Managed hybrid search"),
    P("Algolia or Typesense", "managed", "a", "Fast hosted search for product and content"),
  ] },
  { part: "reranker", label: "Result re-sorting", products: [
    P("Cohere Rerank or Voyage rerankers", "managed", "a", "Hosted rerank APIs"),
    P("BGE rerankers", "open source", "apo", "Self-hostable cross-encoders"),
  ] },
  { part: "ingest", label: "Content intake and parsing", products: [
    P("Unstructured", "open source", "apo", "Parses many document types"),
    P("Apache Tika or LlamaIndex readers", "open source", "apo", "Library-based extraction"),
    P("Cloud document services (Textract, Document Intelligence, Document AI)", "cloud platform", "ap", "Strong on forms and scans"),
  ] },
  { part: "vision-model", label: "Image and document reading", products: [
    P("Azure Document Intelligence", "cloud platform", "ap", "Forms, invoices and layout extraction", "Microsoft has moved its AI services under the Foundry Tools name. Check current naming."),
    P("Amazon Textract", "cloud platform", "ap", "Text and table extraction on AWS"),
    P("Google Document AI", "cloud platform", "ap", "Document parsing on Google Cloud"),
    P("Multimodal language models", "managed", "a", "Read pages and images directly"),
    P("Open vision models (for example YOLO, SAM)", "open source", "apo", "Detection and segmentation you can run yourself"),
  ] },
  { part: "speech", label: "Speech to text and voice", products: [
    P("Deepgram or AssemblyAI", "managed", "apo", "Hosted speech recognition", "Self-hosted options exist but are sales-gated and need specific hardware."),
    P("Cloud speech services (Azure, Google, Amazon Transcribe)", "cloud platform", "ap", "Inside your cloud boundary"),
    P("Whisper (open source)", "open source", "apo", "Self-hostable recognition"),
    P("ElevenLabs or cloud text-to-speech", "managed", "a", "Natural synthetic voices"),
  ] },
  { part: "ml-model", label: "Prediction models", products: [
    P("scikit-learn, XGBoost or LightGBM", "open source", "apo", "Strong, simple baselines for tabular data"),
    P("Prophet or statsforecast", "open source", "apo", "Forecasting with seasonality"),
    P("SageMaker, Vertex AI or Azure ML", "cloud platform", "ap", "Managed training and hosting"),
    P("Databricks", "managed", "ap", "Data and ML on one platform"),
  ] },
  { part: "mlops", label: "Model training and release", products: [
    P("MLflow", "open source", "apo", "Experiment tracking and model registry"),
    P("SageMaker, Vertex AI or Azure ML pipelines", "cloud platform", "ap", "Managed pipelines"),
    P("Weights & Biases", "managed", "ap", "Experiment tracking and reporting", "Part of CoreWeave since 2025. Dedicated cloud and licensed self-managed options exist."),
  ] },
  { part: "feature-store", label: "Prepared data for models", products: [
    P("Feast", "open source", "apo", "Open feature store"),
    P("Databricks or cloud feature stores", "cloud platform", "ap", "Integrated with the warehouse"),
  ] },
  { part: "orchestrator", label: "AI application logic", products: [
    P("Your own code with a model SDK", "open source", "apo", "Often the simplest and most maintainable"),
    P("LangGraph or LlamaIndex", "open source", "apo", "Frameworks for chains and agents"),
    P("Semantic Kernel", "open source", "apo", "Microsoft's orchestration SDK", "In maintenance mode. Microsoft Agent Framework is its successor."),
  ] },
  { part: "agent-runtime", label: "Agent engine", products: [
    P("Claude Agent SDK or OpenAI Agents SDK", "open source", "apo", "Provider SDKs for tool-using agents"),
    P("LangGraph", "open source", "apo", "Stateful agent graphs"),
    P("Temporal", "open source", "apo", "Durable execution for long-running agents"),
  ] },
  { part: "workflow-engine", label: "Job queue and workflow", products: [
    P("Temporal", "open source", "apo", "Durable workflows with retries"),
    P("Cloud workflows (Step Functions, Durable Functions, Cloud Workflows)", "cloud platform", "ap", "Managed state machines"),
    P("Airflow or Prefect", "open source", "apo", "Scheduled and batch pipelines"),
    P("A queue plus workers (SQS, Service Bus, Pub/Sub, RabbitMQ)", "cloud platform", "apo", "Simple and dependable"),
  ] },
  { part: "guardrails", label: "Safety checks", products: [
    P("Llama Guard", "open source", "apo", "Open safety classifier"),
    P("NVIDIA NeMo Guardrails or Guardrails AI", "open source", "apo", "Programmable guardrail frameworks"),
    P("Cloud content safety (Azure AI Content Safety, Bedrock Guardrails)", "cloud platform", "ap", "Managed filters"),
  ] },
  { part: "pii", label: "Privacy protection", products: [
    P("Microsoft Presidio", "open source", "apo", "Open PII detection and redaction"),
    P("Cloud DLP (Google Sensitive Data Protection, Amazon Comprehend, Azure Language)", "cloud platform", "ap", "Managed detection"),
  ] },
  { part: "observability", label: "Monitoring and cost tracking", products: [
    P("Langfuse", "open source", "apo", "Open LLM tracing, evaluation and cost", "Acquired by ClickHouse in January 2026. The core stays open source. Some enterprise features may be commercially licensed."),
    P("LangSmith", "managed", "ap", "Tracing and evaluation for LLM apps", "Self-hosting is an Enterprise add-on."),
    P("Arize Phoenix", "source available", "apo", "Tracing and evaluation you can self-host", "Licensed under the Elastic License 2.0, which is source-available rather than open source, and restricts offering it as a managed service."),
    P("OpenTelemetry with Grafana or Datadog", "open source", "apo", "General observability with LLM extensions"),
  ] },
  { part: "eval", label: "Quality testing", products: [
    P("promptfoo", "open source", "apo", "Test prompts and models from the command line and CI", "OpenAI announced in March 2026 that it would acquire it. We could not confirm the deal closed. Weigh vendor independence."),
    P("Ragas or DeepEval", "open source", "apo", "Metrics for retrieval and generation"),
    P("Braintrust", "managed", "ap", "Evaluation and experiment platform", "Hybrid self-hosting (data in your cloud) is an Enterprise option."),
  ] },
  { part: "identity", label: "Sign-in and permissions", products: [
    P("Microsoft Entra ID", "managed", "ap", "Common for Microsoft estates"),
    P("Okta or Auth0", "managed", "a", "Hosted identity"),
    P("Keycloak", "open source", "apo", "Self-hosted identity provider"),
  ] },
  { part: "warehouse", label: "Data warehouse", products: [
    P("Snowflake or Databricks", "managed", "ap", "Established analytics platforms"),
    P("BigQuery, Redshift or Synapse", "cloud platform", "ap", "Native to each cloud", "Microsoft is steering new Azure work to Microsoft Fabric. Check Synapse's current status."),
    P("PostgreSQL or DuckDB", "open source", "apo", "Fine at modest scale"),
  ] },
  { part: "sql-engine", label: "Safe data-question layer", products: [
    P("dbt Semantic Layer or Cube", "open source", "apo", "Defines trusted metrics the AI can ask for", "dbt's MetricFlow engine is open source, but its Semantic Layer service needs a paid dbt platform account."),
    P("Cloud semantic layers (Looker, Power BI)", "managed", "ap", "Existing business definitions")
  ] },
  { part: "doc-store", label: "Document storage", products: [
    P("Cloud object storage (S3, Blob Storage, Cloud Storage)", "cloud platform", "ap", "Durable and inexpensive"),
    P("SharePoint or Google Drive as the source", "managed", "a", "Often where the documents already live"),
    P("MinIO", "managed", "apo", "S3-compatible storage on your own hardware", "The free community edition is archived and no longer maintained. The vendor's supported route is the commercial AIStor product."),
  ] },
  { part: "cache", label: "Answer cache", products: [
    P("Redis or Valkey", "open source", "apo", "Fast shared cache", "Redis has changed its licence terms in recent years. Valkey is the open-source fork. Check the current licence."),
    P("Provider prompt caching", "managed", "a", "Cheaper repeated prompts without extra infrastructure"),
  ] },
  { part: "memory", label: "Conversation memory", products: [
    P("PostgreSQL or Redis", "open source", "apo", "Simple user and session storage"),
    P("Mem0 or Zep", "open source", "apo", "Memory layers for assistants", "Zep's community edition is deprecated. Its open-source work now focuses on Graphiti, and Zep is mainly a hosted service."),
  ] },
  { part: "ui-chat", label: "Chat interface", products: [
    P("Your own web app (React with an AI SDK)", "open source", "apo", "Full control of look and behaviour"),
    P("Slack or Microsoft Teams bot", "managed", "a", "Meets people where they already work"),
    P("Open WebUI or Chainlit", "open source", "apo", "Ready-made chat front ends", "Open WebUI's licence includes a branding-preservation clause from v0.6.6. Chainlit is now community-maintained."),
  ] },
  { part: "ui-voice", label: "Phone and voice channel", products: [
    P("Twilio or Vonage", "managed", "a", "Programmable telephony"),
    P("Amazon Connect or Genesys", "managed", "ap", "Contact-centre platforms"),
    P("LiveKit", "open source", "apo", "Real-time audio and voice agents"),
  ] },
  { part: "ui-review", label: "Human review queue", products: [
    P("Label Studio", "open source", "apo", "Review and labelling interface"),
    P("Retool or an internal tool", "managed", "a", "Quick review screens on your data"),
    P("Your case-management system", "managed", "ap", "Reuse tools reviewers already know"),
  ] },
  { part: "audit", label: "Audit trail", products: [
    P("Object storage with immutability (for example S3 Object Lock)", "cloud platform", "ap", "Tamper-resistant records"),
    P("Your SIEM (Splunk, Elastic Security, Sentinel)", "managed", "ap", "Central security logging"),
  ] },
  { part: "tools", label: "Connectors to your systems", products: [
    P("Model Context Protocol (MCP) servers", "open source", "apo", "A common way to expose tools to models"),
    P("Your integration platform (MuleSoft, Boomi, Workato)", "managed", "ap", "Reuse existing connectors"),
    P("Direct API clients", "open source", "apo", "Simple and explicit for a few systems"),
  ] },
  { part: "ehr-integration", label: "Health record connector", products: [
    P("Your EHR's FHIR APIs (for example Epic, Oracle Health)", "managed", "ap", "Use the supplier's approved interface"),
    P("Mirth Connect or another integration engine", "managed", "apo", "HL7 and FHIR routing", "Mirth Connect moved to a commercial licence from version 4.6. Open-source forks of the last open version exist."),
    P("Azure Health Data Services or AWS HealthLake", "cloud platform", "ap", "Managed FHIR stores"),
  ] },
  { part: "catalogue", label: "Product catalogue", products: [
    P("Your commerce platform's API (Shopify, commercetools, Salesforce Commerce)", "managed", "a", "Authoritative prices and stock"),
    P("A product information system (for example Akeneo)", "managed", "ap", "Rich product data"),
  ] },
  { part: "sensor-feed", label: "Machine and sensor data", products: [
    P("MQTT or OPC UA gateways (Mosquitto, HiveMQ)", "open source", "apo", "Industrial messaging standards"),
    P("AWS IoT Core or Azure IoT Hub", "cloud platform", "ap", "Managed device connectivity"),
    P("InfluxDB or TimescaleDB", "open source", "apo", "Time-series storage"),
  ] },
  { part: "edge-runtime", label: "On-site model runtime", products: [
    P("ONNX Runtime or NVIDIA Triton (now Dynamo-Triton)", "open source", "apo", "Portable inference on edge hardware"),
    P("AWS IoT Greengrass or Azure IoT Edge", "cloud platform", "ap", "Managed edge deployment"),
    P("NVIDIA Jetson devices", "managed", "apo", "Edge GPU hardware")
  ] },
];
