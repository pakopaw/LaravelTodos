<?php

namespace App\Http\Controllers;

use App\Models\ChecklistTemplate;
use App\Models\Checklist;
use App\Models\User;
use App\Models\TemplateTask;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

class ChecklistTemplateController extends Controller
{
    public function index(Request $request)
    {
        $auth = Auth::user();
        $query = ChecklistTemplate::query();

        if ($auth->status === User::STATUS_ADMIN && $request->has('created_by')) {
            $query->where('created_by', $request->input('created_by'));
        } elseif ($auth->status === User::STATUS_ACTIVE) {
            $query->where('created_by', $auth->id);
        }

        return $query
            ->orderBy('created_by')
            ->orderBy('ordering')
            ->get();
    }

    public function show($id)
    {
        $auth = Auth::user();
        $checklistTemplate = ChecklistTemplate::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $checklistTemplate->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        return $checklistTemplate;
    }

    public function store(Request $request)
    {
        $auth = Auth::user();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'ordering' => 'sometimes|integer',
            'created_by' => 'sometimes|exists:users,id',
        ]);

        if ($auth->status !== User::STATUS_ACTIVE || !isset($validated['created_by'])) {
            $validated['created_by'] = $auth->id;
        }

        $validated['ordering'] = $validated['ordering'] ?? 0;
        $validated['updated_by'] = $auth->id;

        $scope = ChecklistTemplate::where('created_by', $validated['created_by']);
        $maxOrdering = $scope->max('ordering') ?? 0;

        if ($validated['ordering'] <= 0 || $validated['ordering'] > $maxOrdering + 1) {
            $validated['ordering'] = $maxOrdering + 1;
        } else {
            $scope->where('ordering', '>=', $validated['ordering'])->increment('ordering');
        }

        $checklistTemplate = ChecklistTemplate::create($validated);

        return response()->json($checklistTemplate, 201);
    }

    public function update(Request $request, $id)
    {
        $auth = Auth::user();
        $checklistTemplate = ChecklistTemplate::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $checklistTemplate->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'ordering' => 'sometimes|integer',
        ]);

        $validated['updated_by'] = $auth->id;

        if (isset($validated['ordering'])) {
            if ($validated['ordering'] <= 0) {
                unset($validated['ordering']);
            } elseif ($validated['ordering'] !== $checklistTemplate->ordering) {
                $scope = Checklist::where('created_by', $checklistTemplate->created_by)
                    ->where('id', '!=', $checklistTemplate->id)
                    ->orderBy('ordering')
                    ->get();

                $ordered = collect($scope)->values()->toArray();
                $maxOrdering = count($ordered) + 1;
                $newOrdering = $validated['ordering'] > $maxOrdering ? $maxOrdering : $validated['ordering'];

                array_splice($ordered, $newOrdering - 1, 0, [$checklistTemplate]);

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

        $checklistTemplate->update($validated);

        return response()->json($checklistTemplate);
    }

    public function destroy($id)
    {
        $auth = Auth::user();
        $checklistTemplate = ChecklistTemplate::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $checklistTemplate->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        $checklistTemplate->delete();

        Checklist::where('created_by', $checklistTemplate->created_by)
            ->where('ordering', '>', $checklistTemplate->ordering)
            ->decrement('ordering');

        return response()->json(['message' => 'Usunięto listę zadań']);
    }

    public function cloneFromChecklist(Request $request, $checklistId)
    {
        $auth = Auth::user();

        $checklist = Checklist::with('tasks')
            ->when($auth->status !== User::STATUS_ADMIN, function ($query) use ($auth) {
                return $query->where('created_by', $auth->id);
            })
            ->findOrFail($checklistId);

        $validated = $request->validate([
            'name' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'ordering' => 'sometimes|integer',
            'created_by' => 'sometimes|exists:users,id',
        ]);

        $name = $validated['name'] ?? $checklist->name;
        $description = $validated['description'] ?? $checklist->description;

        $createdBy = $auth->id;
        if ($auth->status === User::STATUS_ADMIN && isset($validated['created_by'])) {
            $createdBy = $validated['created_by'];
        }

        $maxOrdering = ChecklistTemplate::where('created_by', $createdBy)->max('ordering') ?? 0;
        $ordering = $validated['ordering'] ?? ($maxOrdering + 1);

        $checklistTemplate = ChecklistTemplate::create([
            'name' => $name,
            'description' => $description,
            'ordering' => $ordering,
            'created_by' => $createdBy,
            'updated_by' => $auth->id,
        ]);

        foreach ($checklist->tasks as $task) {
            TemplateTask::create([
                'checklist_template_id' => $checklistTemplate->id,
                'name' => $task->name,
                'description' => $task->description,
                'ordering' => $task->ordering,
                'created_by' => $createdBy,
                'updated_by' => $auth->id,
            ]);
        }

        return response()->json([
            'message' => 'Szablon utworzony na podstawie checklisty',
            'template' => $checklistTemplate->load('templateTasks'),
        ], 201);
    }

}
