<?php

namespace App\Http\Controllers;

use App\Models\TemplateTask;
use App\Models\ChecklistTemplate;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TemplateTaskController extends Controller
{
    public function index(Request $request)
    {
        $auth = Auth::user();

        $query = TemplateTask::where('created_by', $auth->id)
            ->orderBy('ordering')
            ->orderBy('created_at', 'desc');

        // Filtrowanie po checklist_template_id jeśli podano
        if ($request->has('checklist_template_id')) {
            $query->where('checklist_template_id', $request->checklist_template_id);
        }

        $templateTasks = $query->get();

        return response()->json($templateTasks);
    }

    public function show($id)
    {
        $auth = Auth::user();
        $templateTask = TemplateTask::where('created_by', $auth->id)->findOrFail($id);

        return response()->json($templateTask);
    }

    public function store(Request $request)
    {
        $auth = Auth::user();

        $validated = $request->validate([
            'checklist_template_id' => 'required|exists:checklist_templates,id',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'ordering' => 'integer|min:0',
            'created_by' => 'sometimes|exists:users,id',
        ]);

        if ($auth->status !== User::STATUS_ACTIVE || !isset($validated['created_by'])) {
            $validated['created_by'] = $auth->id;
        }

        // Sprawdź czy szablon należy do użytkownika
        ChecklistTemplate::where('created_by', $auth->id)
            ->findOrFail($validated['checklist_template_id']);

        $scope = TemplateTask::where('created_by', $validated['created_by'])
            ->where('checklist_template_id', $validated['checklist_template_id']);

        $validated['description'] = $validated['description'] ?? null;
        $validated['ordering'] = $validated['ordering'] ?? 0;
        $validated['updated_by'] = $auth->id;

        $maxOrdering = $scope->max('ordering') ?? 0;

        if ($validated['ordering'] <= 0 || $validated['ordering'] > $maxOrdering + 1) {
            $validated['ordering'] = $maxOrdering + 1;
        } else {
            $scope->where('ordering', '>=', $validated['ordering'])->increment('ordering');
        }

        $templateTask = TemplateTask::create($validated);

        return response()->json($templateTask, 201);
    }

    public function update(Request $request, $id)
    {
        $auth = Auth::user();
        $templateTask = TemplateTask::where('created_by', $auth->id)->findOrFail($id);

        $validated = $request->validate([
            'name' => 'string|max:255',
            'description' => 'nullable|string',
            'ordering' => 'integer|min:0'
        ]);

        $templateTask->update(array_merge($validated, [
            'updated_by' => $auth->id
        ]));

        return response()->json($templateTask);
    }

    public function destroy($id)
    {
        $auth = Auth::user();
        $templateTask = TemplateTask::where('created_by', $auth->id)->findOrFail($id);

        $templateTask->delete();

        return response()->json(['message' => 'Zadanie szablonu zostało usunięte']);
    }
}
