import { salesAssistantApi } from "@/api/salesAssistant";
import { capabilityChipClass, humanise } from "@/lib/salesAssistant";
import { cn } from "@/lib/utils";
import { EmptyBlock, ErrorBlock, LoadingBlock, Pill, SalesAssistantShell, SectionCard, useLoad } from "@/components/salesAssistant/shared";

export default function SalesAssistantKnowledgePage() {
  const { data, loading, error, reload } = useLoad(() => salesAssistantApi.getKnowledgeBase(), []);
  return (
    <SalesAssistantShell>
      <p className="text-sm text-muted-foreground">Read-only. This is everything Mia is allowed to say about each product.{data && ` Version ${data.version}.`}</p>
      {loading && !data && <LoadingBlock rows={4} />}
      {error && <ErrorBlock message={error} onRetry={reload} />}
      {data && data.products.length === 0 && <EmptyBlock title="The knowledge base is empty" />}
      {data && data.products.map((p) => (
        <SectionCard key={p.key} title={p.name} testId={`sa-kb-${p.key}`} actions={<Pill tone="info" data-testid={`sa-kb-${p.key}-stage`}>{humanise(p.stage)}</Pill>}>
          <div className="space-y-4">
            <p className="text-sm">{p.one_liner}</p>
            {p.brand_note && <p className="text-xs rounded-md border border-amber-200 bg-amber-50 text-amber-900 p-2" data-testid={`sa-kb-${p.key}-brand`}>{p.brand_note}</p>}
            <p className="text-sm" data-testid={`sa-kb-${p.key}-pricing`}>
              {p.approved_price
                ? <>Approved price: <strong>{p.approved_price}</strong></>
                : <><strong>No approved price: Mia never quotes.</strong> <span className="text-muted-foreground">{p.pricing_note}</span></>}
            </p>
            <div>
              <h4 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Capabilities</h4>
              <ul className="space-y-2">
                {p.capabilities.map((c) => (
                  <li key={c.key} className="flex flex-wrap items-start gap-2 text-sm" data-testid={`sa-kb-capability`} data-status={c.status}>
                    <span className={cn("inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", capabilityChipClass(c.status))} data-testid="sa-kb-capability-status">{humanise(c.status)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{c.label}</p>
                      {c.say && <p className="text-muted-foreground">{c.say}</p>}
                      {c.caveat && <p className="text-xs text-muted-foreground">Caveat: {c.caveat}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            {p.limitations.length > 0 && (
              <div>
                <h4 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Limitations</h4>
                <ul className="list-disc pl-5 text-sm space-y-1">{p.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
              </div>
            )}
          </div>
        </SectionCard>
      ))}
    </SalesAssistantShell>
  );
}
