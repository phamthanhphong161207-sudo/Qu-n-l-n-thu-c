'use client'

import { useMemo, useState, useTransition } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { SectionBanner } from '@/components/section-banner'
import { RecipeEditorDialog } from '@/components/recipes/recipe-editor-dialog'
import { deleteRecipe } from '@/app/actions'
import { formatKg, formatVND, normalizeText } from '@/lib/format'
import type { Herb, RecipeWithItems } from '@/lib/types'

export function RecipesPanel({ herbs, recipes }: { herbs: Herb[]; recipes: RecipeWithItems[] }) {
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<{ open: boolean; recipe: RecipeWithItems | null; key: number }>({
    open: false,
    recipe: null,
    key: 0,
  })
  const [isPending, startTransition] = useTransition()
  const herbById = useMemo(() => new Map(herbs.map((h) => [h.id, h])), [herbs])

  const filtered = useMemo(() => {
    const q = normalizeText(query)
    if (!q) return recipes
    return recipes.filter(
      (r) =>
        normalizeText(r.name).includes(q) ||
        r.items.some((i) => normalizeText(herbById.get(i.herbId)?.name ?? '').includes(q)),
    )
  }, [recipes, query, herbById])

  function openEditor(recipe: RecipeWithItems | null) {
    setEditor((s) => ({ open: true, recipe, key: s.key + 1 }))
  }

  function handleDelete(recipe: RecipeWithItems) {
    if (!confirm(`Xóa bài thuốc "${recipe.name}"?`)) return
    startTransition(async () => {
      const res = await deleteRecipe(recipe.id)
      if (res.ok) toast.success('Đã xóa bài thuốc')
      else toast.error(res.error)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionBanner
        image="/images/bai-thuoc.png"
        title="Đơn thuốc gia truyền"
        description="Lưu lại các bài thuốc với định lượng từng vị cho 1 thang. Dùng lại nhanh khi bán hàng."
      >
        <Button onClick={() => openEditor(null)}>
          <Plus aria-hidden="true" />
          Thêm đơn thuốc
        </Button>
      </SectionBanner>

      <div className="relative w-full sm:w-80">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên đơn hoặc vị thuốc..."
          className="bg-card pl-8"
          aria-label="Tìm đơn thuốc"
        />
      </div>

      {recipes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Chưa có bài thuốc nào. Bấm &quot;Thêm đơn thuốc&quot; để lưu bài thuốc đầu tiên.
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Không tìm thấy bài thuốc phù hợp.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((r) => {
            const totalKg = r.items.reduce((s, i) => s + i.qtyKg, 0)
            const price = r.items.reduce(
              (s, i) => s + i.qtyKg * (herbById.get(i.herbId)?.salePrice ?? 0),
              0,
            )
            return (
              <Card key={r.id} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="font-serif text-lg text-primary">{r.name}</CardTitle>
                  <CardDescription>
                    {r.items.length} vị · {formatKg(totalKg)} / thang · ước tính {formatVND(price)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3">
                  <ul className="flex flex-wrap gap-1.5">
                    {r.items.map((i) => (
                      <li
                        key={i.herbId}
                        className="rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground"
                      >
                        {herbById.get(i.herbId)?.name ?? 'Đã xóa'} · {formatKg(i.qtyKg)}
                      </li>
                    ))}
                  </ul>
                  {r.note ? (
                    <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{r.note}</p>
                  ) : null}
                </CardContent>
                <CardFooter className="justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEditor(r)}>
                    <Pencil aria-hidden="true" />
                    Sửa
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDelete(r)}
                    disabled={isPending}
                  >
                    <Trash2 aria-hidden="true" />
                    Xóa
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      <RecipeEditorDialog
        key={editor.key}
        open={editor.open}
        recipe={editor.recipe}
        herbs={herbs}
        onOpenChange={(open) => setEditor((s) => ({ ...s, open }))}
      />
    </div>
  )
}
