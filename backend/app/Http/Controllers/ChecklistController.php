<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Checklist;
use App\Models\ChecklistTemplate;
use App\Models\Task;
use App\Models\TemplateTask;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ChecklistController extends Controller
{
    public function index(Request $request)
    {
        $auth = Auth::user();
        $query = Checklist::query();

        if ($auth->status === User::STATUS_ADMIN && $request->has('created_by')) {
            $query->where('created_by', $request->input('created_by'));
        } elseif ($auth->status === User::STATUS_ACTIVE) {
            $query->where('created_by', $auth->id);
        }

        if ($request->filled('category_id')) {
            $query->where('category_id', $request->input('category_id'));
        }

        return $query
            ->orderBy('created_by')
            ->orderBy('category_id')
            ->orderBy('ordering')
            ->get();
    }

    public function show($id)
    {
        $auth = Auth::user();
        $checklist = Checklist::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $checklist->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        return $checklist;
    }

    public function store(Request $request)
    {
        $auth = Auth::user();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'category_id' => 'required|exists:categories,id',
            'ordering' => 'sometimes|integer',
            'created_by' => 'sometimes|exists:users,id',
        ]);

        if ($auth->status !== User::STATUS_ACTIVE || !isset($validated['created_by'])) {
            $validated['created_by'] = $auth->id;
        }

        $validated['ordering'] = $validated['ordering'] ?? 0;
        $validated['updated_by'] = $auth->id;

        $scope = Checklist::where('created_by', $validated['created_by'])
            ->where('category_id', $validated['category_id']);

        $maxOrdering = $scope->max('ordering') ?? 0;

        if ($validated['ordering'] <= 0 || $validated['ordering'] > $maxOrdering + 1) {
            $validated['ordering'] = $maxOrdering + 1;
        } else {
            $scope->where('ordering', '>=', $validated['ordering'])->increment('ordering');
        }

        $checklist = Checklist::create($validated);

        return response()->json($checklist, 201);
    }

    public function update(Request $request, $id)
    {
        $auth = Auth::user();
        $checklist = Checklist::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $checklist->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'category_id' => 'sometimes|exists:categories,id',
            'ordering' => 'sometimes|integer',
        ]);

        $validated['updated_by'] = $auth->id;

        if (isset($validated['ordering'])) {
            if ($validated['ordering'] <= 0) {
                unset($validated['ordering']);
            } elseif ($validated['ordering'] !== $checklist->ordering) {
                $scope = Checklist::where('created_by', $checklist->created_by)
                    ->where('category_id', $checklist->category_id)
                    ->where('id', '!=', $checklist->id)
                    ->orderBy('ordering')
                    ->get();

                $ordered = collect($scope)->values()->toArray();
                $maxOrdering = count($ordered) + 1;
                $newOrdering = $validated['ordering'] > $maxOrdering ? $maxOrdering : $validated['ordering'];

                array_splice($ordered, $newOrdering - 1, 0, [$checklist]);

                foreach ($ordered as $index => $item) {
                    if ($item instanceof Checklist) {
                        $item->update(['ordering' => $index + 1]);
                    } else {
                        Checklist::where('id', $item['id'])->update(['ordering' => $index + 1]);
                    }
                }

                $validated['ordering'] = $newOrdering;
            }
        }

        $checklist->update($validated);

        return response()->json($checklist);
    }

    public function destroy($id)
    {
        $auth = Auth::user();
        $checklist = Checklist::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $checklist->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        $checklist->delete();

        Checklist::where('created_by', $checklist->created_by)
            ->where('category_id', $checklist->category_id)
            ->where('ordering', '>', $checklist->ordering)
            ->decrement('ordering');

        return response()->json(['message' => 'Usunięto listę zadań']);
    }

    public function clone($id)
    {
        $auth = Auth::user();
        $original = Checklist::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $original->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        DB::beginTransaction();

        try {
            $baseName = $original->name;
            $newName = $baseName . ' - Kopia';
            $suffix = 2;

            while (
            Checklist::where('created_by', $auth->id)
                ->where('category_id', $original->category_id)
                ->where('name', $newName)
                ->exists()
            ) {
                $newName = $baseName . ' - Kopia ' . $suffix++;
            }

            $newOrdering = $original->ordering + 1;

            Checklist::where('created_by', $original->created_by)
                ->where('category_id', $original->category_id)
                ->where('ordering', '>=', $newOrdering)
                ->increment('ordering');

            $newChecklist = Checklist::create([
                'name' => $newName,
                'description' => $original->description,
                'category_id' => $original->category_id,
                'ordering' => $newOrdering,
                'created_by' => $auth->id,
                'updated_by' => $auth->id,
            ]);

            $tasks = Task::where('checklist_id', $original->id)->get();

            foreach ($tasks as $task) {
                Task::create([
                    'name' => $task->name,
                    'description' => $task->description,
                    'status' => Task::STATUS_UNDONE,
                    'checklist_id' => $newChecklist->id,
                    'ordering' => $task->ordering,
                    'created_by' => $auth->id,
                    'updated_by' => $auth->id,
                ]);
            }

            DB::commit();

            return response()->json($newChecklist, 201);
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json(['error' => 'Błąd powielania listy zadań'], 500);
        }
    }

    public function createFromTemplateChecklist(Request $request, $templateChecklistId, $categoryId)
    {
        $auth = Auth::user();

        $templateChecklist = ChecklistTemplate::with('templateTasks')
            ->when($auth->status !== User::STATUS_ADMIN, function ($query) use ($auth) {
                return $query->where('created_by', $auth->id);
            })
            ->findOrFail($templateChecklistId);

        Category::when($auth->status !== User::STATUS_ADMIN, function ($query) use ($auth) {
                return $query->where('created_by', $auth->id);
            })
            ->findOrFail($categoryId);

        $validated = $request->validate([
            'name' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'ordering' => 'sometimes|integer',
            'created_by' => 'sometimes|exists:users,id',
        ]);

        $name = $validated['name'] ?? $templateChecklist->name;
        $description = $validated['description'] ?? $templateChecklist->description;

        $createdBy = $auth->id;
        if ($auth->status === User::STATUS_ADMIN && isset($validated['created_by'])) {
            $createdBy = $validated['created_by'];
        }

        $maxOrdering = Checklist::where('created_by', $createdBy)->where('category_id', $categoryId)->max('ordering') ?? 0;
        $ordering = $validated['ordering'] ?? ($maxOrdering + 1);

        $checklist = Checklist::create([
            'name' => $name,
            'description' => $description,
            'category_id' => $categoryId,
            'ordering' => $ordering,
            'created_by' => $createdBy,
            'updated_by' => $auth->id,
        ]);

        foreach ($templateChecklist->templateTasks as $templateTask) {
            Task::create([
                'checklist_id' => $checklist->id,
                'name' => $templateTask->name,
                'description' => $templateTask->description,
                'ordering' => $templateTask->ordering,
                'created_by' => $createdBy,
                'updated_by' => $auth->id,
            ]);
        }

        return response()->json([
            'message' => 'Checklista utworzona na podstawie szablonu',
            'checklist' => $checklist->load('tasks'),
        ], 201);
    }

}
