<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Http\Response;

class TaskController extends Controller
{
    public function index(Request $request)
    {
        $auth = Auth::user();
        $query = Task::query();

        if ($auth->status === User::STATUS_ADMIN && $request->has('created_by')) {
            $query->where('created_by', $request->input('created_by'));
        } elseif ($auth->status === User::STATUS_ACTIVE) {
            $query->where('created_by', $auth->id);
        }

        if ($request->filled('checklist_id')) {
            $query->where('checklist_id', $request->input('checklist_id'));
        }

        return $query
            ->orderBy('created_by')
            ->orderBy('checklist_id')
            ->orderBy('ordering')
            ->get();
    }

    public function show($id)
    {
        $auth = Auth::user();
        $task = Task::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $task->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        return $task;
    }

    public function store(Request $request)
    {
        $auth = Auth::user();

        try {
            $validated = $request->validate([
                'name' => 'required|string|max:255',
                'description' => 'nullable|string',
                'checklist_id' => 'required|exists:checklists,id',
                'ordering' => 'sometimes|integer',
                'status' => 'sometimes|integer|in:' . implode(',', array_keys(Task::STATUS_NAMES)),
                'created_by' => 'sometimes|exists:users,id',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            abort(500, 'Błąd walidacji danych wejściowych');
        }

        if ($auth->status !== User::STATUS_ACTIVE || !isset($validated['created_by'])) {
            $validated['created_by'] = $auth->id;
        }

        $validated['status'] = $validated['status'] ?? Task::STATUS_UNDONE;
        $validated['description'] = $validated['description'] ?? null;
        $validated['ordering'] = $validated['ordering'] ?? 0;
        $validated['updated_by'] = $auth->id;

        $scope = Task::where('created_by', $validated['created_by'])
            ->where('checklist_id', $validated['checklist_id']);

        $maxOrdering = $scope->max('ordering') ?? 0;

        if ($validated['ordering'] <= 0 || $validated['ordering'] > $maxOrdering + 1) {
            $validated['ordering'] = $maxOrdering + 1;
        } else {
            $scope->where('ordering', '>=', $validated['ordering'])->increment('ordering');
        }

        $task = Task::create($validated);

        return response()->json($task, 201);
    }

    public function update(Request $request, $id)
    {
        $auth = Auth::user();
        $task = Task::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $task->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        try {
            $validated = $request->validate([
                'name' => 'sometimes|string|max:255',
                'description' => 'nullable|string',
                'status' => 'sometimes|integer|in:' . implode(',', array_keys(Task::STATUS_NAMES)),
                'checklist_id' => 'sometimes|exists:checklists,id',
                'ordering' => 'sometimes|integer',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            abort(500, 'Błąd walidacji danych wejściowych');
        }

        $validated['updated_by'] = $auth->id;

        if (isset($validated['ordering'])) {
            if ($validated['ordering'] <= 0) {
                unset($validated['ordering']);
            } elseif ($validated['ordering'] !== $task->ordering) {
                $scope = Task::where('created_by', $task->created_by)
                    ->where('checklist_id', $task->checklist_id)
                    ->where('id', '!=', $task->id)
                    ->orderBy('ordering')
                    ->get();

                $ordered = collect($scope)->values()->toArray();
                $maxOrdering = count($ordered) + 1;
                $newOrdering = $validated['ordering'] > $maxOrdering ? $maxOrdering : $validated['ordering'];

                array_splice($ordered, $newOrdering - 1, 0, [$task]);

                foreach ($ordered as $index => $item) {
                    if ($item instanceof Task) {
                        $item->update(['ordering' => $index + 1]);
                    } else {
                        Task::where('id', $item['id'])->update(['ordering' => $index + 1]);
                    }
                }

                $validated['ordering'] = $newOrdering;
            }
        }

        $task->update($validated);

        return response()->json($task);
    }

    public function destroy($id)
    {
        $auth = Auth::user();
        $task = Task::findOrFail($id);

        if (
            $auth->status !== User::STATUS_ADMIN &&
            $task->created_by !== $auth->id
        ) {
            return response()->json(['error' => 'Brak dostępu'], Response::HTTP_FORBIDDEN);
        }

        $task->delete();

        Task::where('created_by', $task->created_by)
            ->where('checklist_id', $task->checklist_id)
            ->where('ordering', '>', $task->ordering)
            ->decrement('ordering');

        return response()->json(['message' => 'Zadanie usunięte']);
    }
}
