<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\Response as ResponseAlias;

class CategoryController extends Controller
{
    public function index(Request $request)
    {
        $auth = Auth::user();
        $query = Category::query();

        if ($auth->status === User::STATUS_ADMIN && $request->has('created_by')) {
            $query->where('created_by', $request->input('created_by'));
        } elseif ($auth->status === User::STATUS_ACTIVE) {
            $query->where('created_by', $auth->id);
        }

        if ($request->filled('parent_id')) {
            $query->where('parent_id', $request->input('parent_id'));
        }

        return $query
            ->orderBy('created_by')
            ->orderBy('parent_id')
            ->orderBy('ordering')
            ->get();
    }

    public function show($id)
    {
        $auth = Auth::user();
        $category = Category::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $category->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], ResponseAlias::HTTP_FORBIDDEN);
        }

        return $category;
    }

    public function store(Request $request)
    {
        $auth = Auth::user();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'parent_id' => 'nullable|exists:categories,id',
            'ordering' => 'sometimes|integer',
            'created_by' => 'sometimes|exists:users,id',
        ]);

        if ($auth->status !== User::STATUS_ACTIVE || !isset($validated['created_by'])) {
            $validated['created_by'] = $auth->id;
        }

        $validated['parent_id'] = $validated['parent_id'] ?? null;
        $validated['ordering'] = $validated['ordering'] ?? 0;
        $validated['updated_by'] = $auth->id;

        $scope = Category::where('created_by', $validated['created_by'])
            ->where('parent_id', $validated['parent_id']);

        $maxOrdering = $scope->max('ordering') ?? 0;

        if ($validated['ordering'] <= 0 || $validated['ordering'] > $maxOrdering + 1) {
            $validated['ordering'] = $maxOrdering + 1;
        } else {
            $scope->where('ordering', '>=', $validated['ordering'])->increment('ordering');
        }

        $category = Category::create($validated);

        return response()->json($category, 201);
    }

    public function update(Request $request, $id)
    {
        $auth = Auth::user();
        $category = Category::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $category->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], ResponseAlias::HTTP_FORBIDDEN);
        }

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'parent_id' => 'nullable|exists:categories,id',
            'ordering' => 'sometimes|integer',
        ]);

        $validated['updated_by'] = $auth->id;

        if (isset($validated['ordering'])) {
            if ($validated['ordering'] <= 0) {
                unset($validated['ordering']);
            } elseif ($validated['ordering'] !== $category->ordering) {
                $scope = Category::where('created_by', $category->created_by)
                    ->where('parent_id', $category->parent_id)
                    ->where('id', '!=', $category->id)
                    ->orderBy('ordering');

                $all = $scope->get();

                $ordered = collect($all)->values()->toArray();
                $maxOrdering = count($ordered) + 1;
                $newOrdering = $validated['ordering'] > $maxOrdering ? $maxOrdering : $validated['ordering'];

                array_splice($ordered, $newOrdering - 1, 0, [$category]);

                foreach ($ordered as $index => $item) {
                    if ($item instanceof Category) {
                        $item->update(['ordering' => $index + 1]);
                    } else {
                        Category::where('id', $item['id'])->update(['ordering' => $index + 1]);
                    }
                }

                $validated['ordering'] = $newOrdering;
            }
        }

        $category->update($validated);

        return response()->json($category);
    }

    public function destroy(Request $request, $id)
    {
        $auth = Auth::user();
        $category = Category::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $category->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], ResponseAlias::HTTP_FORBIDDEN);
        }

        if ($request->query('recursive') == '1') {
            $this->deleteSubtree($category);
        } else {
            $category->delete();
        }

        // Przesuń ordering pozostałych w górę
        Category::where('created_by', $category->created_by)
            ->where('parent_id', $category->parent_id)
            ->where('ordering', '>', $category->ordering)
            ->decrement('ordering');

        return response()->json(['message' => 'Kategoria usunięta']);
    }

    protected function deleteSubtree(Category $category)
    {
        foreach ($category->children as $child) {
            $this->deleteSubtree($child);
            $child->delete();
        }

        $category->delete();
    }
}
