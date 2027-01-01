# CRM lead deduplication in n8n

A sales team gets four leads. One already exists, one is new, one repeats the new lead in a different format, and one has an invalid identifier. Which records should reach a paid enrichment service?

**Only `DEMO0101` qualifies.** This workflow also demonstrates how a failed CRM write can be retried without inserting the same contact twice.

[Download workflow JSON](https://raw.githubusercontent.com/MaherAlghazawi/n8n-crm-deduplication/main/workflow.json) · [Try the duplicate check in your browser](https://maheralghazawi.com/projects/gcc-lead-generation/#dedup-demo) · [Read the tests](workflow.test.mjs)

## Run in n8n

1. Save [workflow.json](workflow.json) and select **Import from File** in the n8n workflow editor.
2. Select **Execute workflow**. The manual trigger loads four synthetic contacts. All processing happens in memory with no credentials or network calls.
3. Inspect **Check keys and replay**, then **Simulate write failure and retry**. Each execution starts with a fresh copy of the sample data.

| Stage | Expected output |
| --- | --- |
| Normalize and filter | `firstRun.insert` contains only `DEMO0101` |
| Replay after saving | `secondRun.insert` is empty |
| Simulate an outage before committing | `recovery.afterFailure` contains only the original `DEMO0100` |
| Retry the pending write | `recovery.retry` contains `DEMO0101` |
| Repeat the request | `recovery.replay` is empty |

## Run the tests locally

With Node.js 20 or later, run these commands from a terminal.

```sh
git clone https://github.com/MaherAlghazawi/n8n-crm-deduplication.git
cd n8n-crm-deduplication
node --test workflow.test.mjs
```

The tests execute the JavaScript embedded in this export with a small stand-in for `$input.first()`. They check node connections, normalization, invalid input, empty batches and retry behavior. Use the n8n editor to check the runtime integration.

## Engineering decisions

The first pass builds a set of saved keys and adds each valid new key as soon as it appears. This catches duplicates within the same batch before enrichment. The separate write simulation checks committed keys again when retrying a request.

The demo uses synthetic identifiers and a known failure before commit. A production service needs durable uniqueness constraints for concurrent writes. If the CRM has accepted a request but its response is lost, reconcile the saved state or reuse an idempotency key before retrying.

## تجربة المسار بالعربية

يستقبل المسار أربعة سجلات تجريبية، ويستبعد سجلًا محفوظًا وآخر مكرّرًا ومعرّفًا غير صالح. يبقى سجل جديد واحد فقط. تحاكي الخطوة الأخيرة تعذّر الحفظ ثم نجاح إعادة المحاولة. عند تكرار الطلب لا يُضاف سجل آخر.

استورد [ملف المسار](workflow.json) في n8n واختر **Execute workflow**، ثم افتح مخرجات العقدة الأخيرة. ستجد المعرّف `DEMO0101` في `recovery.retry` وقائمة فارغة في `recovery.replay`. تعمل التجربة ببيانات اصطناعية داخل الذاكرة. يمكنك أيضًا [تجربة منع التكرار في المتصفح](https://maheralghazawi.com/ar/projects/gcc-lead-generation/#dedup-demo).

[Maher Alghazawi](https://github.com/MaherAlghazawi) · [AI & automation portfolio](https://maheralghazawi.com/)
