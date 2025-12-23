import { useEffect, useState, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { API_URL } from '@/config.js'
import UserMenu from "../Auth/UserMenu.jsx";
import {
    DndContext,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors
} from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    useSortable,
    verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export default function ChecklistTemplate() {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [editingValue, setEditingValue] = useState("");
    const [addingNew, setAddingNew] = useState(false);
    const [error, setError] = useState("");
    const [editingDescription, setEditingDescription] = useState("");
    const newTemplateRef = useRef(null);
    const inputRef = useRef(null);
    const navigate = useNavigate();

    const token = localStorage.getItem('token');
    const apiConfig = {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    // Pobierz szablony i liczbę zadań dla każdego
    const fetchTemplates = async () => {
        setLoading(true);
        try {
            const [templateRes, taskRes] = await Promise.all([
                axios.get(`${API_URL}/checklist-templates`, apiConfig),
                axios.get(`${API_URL}/template-tasks`, apiConfig)
            ]);

            console.log("Szablony:", templateRes.data);
            console.log("Zadania:", taskRes.data);

            const templates = Array.isArray(templateRes.data) ? templateRes.data : [];
            const tasks = Array.isArray(taskRes.data) ? taskRes.data : [];
            const taskCounts = {};
            tasks.forEach(task => {
                const checklistTemplateId = task.checklist_template_id;
                if (checklistTemplateId) {
                    if (!taskCounts[checklistTemplateId]) {
                        taskCounts[checklistTemplateId] = 0;
                    }
                    taskCounts[checklistTemplateId] += 1;
                }
            });

            console.log("Liczniki zadań:", taskCounts);

            const templatesWithCounts = templates.map(template => ({
                ...template,
                taskCount: taskCounts[template.id] || 0
            }));

            console.log("Szablony z licznikami:", templatesWithCounts);
            setTemplates(templatesWithCounts);

        } catch (error) {
            console.error("Błąd pobierania szablonów:", error);
            setTemplates([]);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchTemplates();
    }, []);

    const handleAdd = () => {
        setAddingNew(true);
        setEditingId("new");
        setEditingValue("");
        setEditingDescription("");
        setError("");
        setTimeout(() => {
            if (newTemplateRef.current) {
                newTemplateRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
            }
        }, 100);
    };

    const handleEdit = (template) => {
        setEditingId(template.id);
        setEditingValue(template.name);
        setEditingDescription(template.description || "");
        setAddingNew(false);
        setError("");
    };

    const handleSave = async (valueFromInput) => {
        // Użyj wartości z inputa, jeśli została przekazana, w przeciwnym razie użyj editingValue
        const name = (valueFromInput || editingValue || inputRef.current?.value || "").trim();
        if (!name) {
            setError("Nazwa szablonu nie może być pusta.");
            return;
        }

        // Pobierz opis z textarea, jeśli jest dostępny
        const descriptionTextarea = document.querySelector(`textarea[key*="textarea-desc-${editingId}"]`) || 
                                     document.querySelector(`textarea[key*="textarea-desc"]`);
        const description = descriptionTextarea?.value || editingDescription;

        try {
            if (addingNew) {
                await axios.post(`${API_URL}/checklist-templates`, {
                    name,
                    description: description.trim() || null
                }, apiConfig);
            } else {
                await axios.patch(`${API_URL}/checklist-templates/${editingId}`, {
                    name,
                    description: description.trim() || null
                }, apiConfig);
            }

            setEditingId(null);
            setEditingValue("");
            setEditingDescription("");
            setAddingNew(false);
            setError("");
            fetchTemplates();
        } catch (error) {
            console.error("Błąd zapisywania szablonu:", error);
            setError("Wystąpił błąd podczas zapisywania.");
        }
    };

    const handleCancel = () => {
        if (addingNew) {
            setAddingNew(false);
        }
        setEditingId(null);
        setEditingValue("");
        setEditingDescription("");
        setError("");
    };

    const handleDelete = async (template) => {
        if (window.confirm(`Czy na pewno chcesz usunąć szablon "${template.name}"?`)) {
            try {
                await axios.delete(`${API_URL}/checklist-templates/${template.id}`, apiConfig);
                fetchTemplates();
            } catch (error) {
                console.error("Błąd usuwania szablonu:", error);
                setError("Wystąpił błąd podczas usuwania szablonu.");
            }
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = templates.findIndex(item => item.id === active.id);
        const newIndex = templates.findIndex(item => item.id === over.id);

        const newTemplates = arrayMove(templates, oldIndex, newIndex);
        setTemplates(newTemplates);

        try {
            await axios.patch(
                `${API_URL}/checklist-templates/${active.id}`,
                { ordering: newIndex + 1 },
                apiConfig
            );
        } catch {
            fetchTemplates();
        }
    };

    function SortableTemplate({ template, isDraggable, isEditing, editingValue, setEditingValue,
                                  editingDescription, setEditingDescription, onSave, onCancel,
                                  error, inputRef }) {
        const {
            attributes,
            listeners,
            setNodeRef,
            transform,
            transition,
            isDragging
        } = useSortable({ id: template.id });

        const wasEditingRef = useRef(false);

        useEffect(() => {
            // Ustaw focus tylko gdy isEditing zmienia się z false na true
            if (isEditing && !wasEditingRef.current && inputRef.current) {
                inputRef.current.focus();
                // Opcjonalnie: ustaw kursor na końcu tekstu przy rozpoczęciu edycji
                const length = editingValue.length;
                inputRef.current.setSelectionRange(length, length);
            }
            wasEditingRef.current = isEditing;
        }, [isEditing, inputRef, editingValue]);

        const style = {
            transform: CSS.Transform.toString(transform),
            transition,
            opacity: isDragging ? 0.5 : 1,
            background: isDragging ? "#f8f9fa" : undefined,
            cursor: (!isEditing && template.id !== "new") ? "pointer" : "default"
        };

        // Kliknięcie w <li> - nawigacja do szczegółów szablonu
        const handleLiClick = (e) => {
            if (isEditing || template.id === "new") return;
            if (e.target.closest("button")) return;
            navigate(`/template-tasks/${template.id}`);
        };

        const handleKeyDown = (e) => {
            if (e.key === "Enter" && e.ctrlKey) {
                e.preventDefault();
                // Synchronizuj wartość przed zapisem
                if (inputRef.current) {
                    const value = inputRef.current.value;
                    setEditingValue(value);
                    // Wywołaj onSave z wartością
                    setTimeout(() => {
                        onSave(value);
                    }, 0);
                } else {
                    onSave();
                }
            } else if (e.key === "Escape") {
                onCancel();
            }
        };

        return (
            <li
                ref={template.id === "new" ? (el) => { setNodeRef(el); newTemplateRef.current = el; } : setNodeRef}
                style={style}
                className="list-group-item d-flex justify-content-between align-items-center"
                onClick={handleLiClick}
            >
                <span className="d-flex align-items-center w-100">
                    {isDraggable && !isEditing && (
                        <>
                            <button
                                type="button"
                                className="btn btn-light btn-sm me-2 grip-btn"
                                style={{
                                    background: "#f8f9fa",
                                    border: "none",
                                    color: "#b0b0b0",
                                    padding: "4px 7px",
                                    transition: "color 0.2s, background 0.2s"
                                }}
                                {...attributes}
                                {...listeners}
                                tabIndex={0}
                                title="Przeciągnij, by zmienić kolejność"
                            >
                                <i className="fas fa-grip-vertical"></i>
                            </button>

                            {isEditing ? (
                                <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                    <input
                                        key={`input-name-${template.id}-${isEditing ? 'editing' : 'view'}`}
                                        ref={inputRef}
                                        type="text"
                                        className={`form-control form-control-sm ${error ? "is-invalid" : ""} mb-2`}
                                        defaultValue={editingValue}
                                        onChange={() => {
                                            // Synchronizuj z state tylko dla walidacji błędów
                                            // Wartość jest zarządzana przez przeglądarkę (uncontrolled component)
                                            if (error) setError("");
                                        }}
                                        onBlur={() => {
                                            // Synchronizuj wartość przy utracie focusu
                                            if (inputRef.current) {
                                                setEditingValue(inputRef.current.value);
                                            }
                                        }}
                                        onKeyDown={handleKeyDown}
                                        placeholder="Nazwa szablonu"
                                        maxLength={255}
                                        style={{ width: "100%" }}
                                    />
                                    <textarea
                                        key={`textarea-desc-${template.id}-${isEditing ? 'editing' : 'view'}`}
                                        className="form-control form-control-sm"
                                        defaultValue={editingDescription}
                                        onChange={() => {
                                            // Wartość jest zarządzana przez przeglądarkę
                                        }}
                                        onBlur={(e) => {
                                            // Synchronizuj wartość przy utracie focusu
                                            setEditingDescription(e.target.value);
                                        }}
                                        placeholder="Opis (opcjonalnie)"
                                        rows="2"
                                        style={{ width: "100%", resize: "none" }}
                                    />
                                    {error && (
                                        <div className="invalid-feedback" style={{ display: "block", fontSize: "0.85em" }}>
                                            {error}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <>
                                    <span className="flex-grow-1">
                                        {template.name}
                                        <span className="category-count ms-1 small text-secondary opacity-50">
                                            ({template.taskCount})
                                        </span>
                                    </span>
                                </>
                            )}
                        </>
                    )}

                    {!isDraggable && isEditing && (
                        <div className="w-100">
                            <input
                                key={`input-name-${template.id}-${isEditing ? 'editing' : 'view'}`}
                                ref={inputRef}
                                type="text"
                                className={`form-control form-control-sm ${error ? "is-invalid" : ""} mb-2`}
                                defaultValue={editingValue}
                                onChange={() => {
                                    // Synchronizuj z state tylko dla walidacji błędów
                                    // Wartość jest zarządzana przez przeglądarkę (uncontrolled component)
                                    if (error) setError("");
                                }}
                                onBlur={() => {
                                    // Synchronizuj wartość przy utracie focusu
                                    if (inputRef.current) {
                                        setEditingValue(inputRef.current.value);
                                    }
                                }}
                                onKeyDown={handleKeyDown}
                                placeholder="Nazwa szablonu"
                                maxLength={255}
                                style={{ width: "100%" }}
                            />
                            <textarea
                                key={`textarea-desc-${template.id}-${isEditing ? 'editing' : 'view'}`}
                                className="form-control form-control-sm"
                                defaultValue={editingDescription}
                                onChange={() => {
                                    // Wartość jest zarządzana przez przeglądarkę
                                }}
                                onBlur={(e) => {
                                    // Synchronizuj wartość przy utracie focusu
                                    setEditingDescription(e.target.value);
                                }}
                                placeholder="Opis (opcjonalnie)"
                                rows="2"
                                style={{ width: "100%", resize: "none" }}
                            />
                            {error && (
                                <div className="invalid-feedback" style={{ display: "block", fontSize: "0.85em" }}>
                                    {error}
                                </div>
                            )}
                        </div>
                    )}

                    {!isEditing && !isDraggable && (
                        <div className="w-100">
                            {template.name}
                            <span className="category-count ms-1 small text-secondary opacity-50">
                                ({template.taskCount})
                            </span>
                        </div>
                    )}
                </span>

                <span className="d-flex align-items-start ms-2">
                    {isEditing ? (
                        <>
                            <button
                                className="btn btn-success btn-sm me-1"
                                title="Zatwierdź (Ctrl+Enter)"
                                onClick={onSave}
                            >
                                <i className="fas fa-check"></i>
                            </button>
                            <button
                                className="btn btn-secondary btn-sm"
                                title="Anuluj (Esc)"
                                onClick={onCancel}
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </>
                    ) : template.id !== "new" && (
                        <>
                            <button
                                className="btn btn-sm link-primary me-2 px-1"
                                title="Edytuj"
                                onClick={e => { e.stopPropagation(); handleEdit(template); }}
                            >
                                <i className="fas fa-pencil"></i>
                            </button>
                            <button
                                className="btn btn-sm link-danger px-1"
                                title="Usuń"
                                onClick={e => { e.stopPropagation(); handleDelete(template); }}
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </>
                    )}
                </span>
            </li>
        );
    }

    const allTemplates = addingNew
        ? [...templates, { id: "new", name: "", description: "", taskCount: 0 }]
        : templates;

    return (
        <div className="container max-width-800 mt-5">
            <div className="d-flex align-items-center justify-content-between mb-2">
                <nav aria-label="breadcrumb" className="me-3">
                    <ol className="breadcrumb mb-0 text-xs">
                        <li className="breadcrumb-item">
                            <Link to="/">Start</Link>
                        </li>
                        <li className="breadcrumb-item active" aria-current="page">
                            Szablony checklist
                        </li>
                    </ol>
                </nav>
                <UserMenu />
            </div>

            <div className="d-flex justify-content-between align-items-center mb-4">
                <h1 className="h3 mb-0">Szablony checklist</h1>
                <div className="d-flex gap-2">
                    <button
                        className="btn btn-primary"
                        onClick={handleAdd}
                        disabled={addingNew || editingId}
                    >
                        <i className="fas fa-plus me-1"></i>Nowy szablon
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-5">
                    <div className="spinner-border" role="status"></div>
                </div>
            ) : allTemplates.length === 0 ? (
                <div className="alert alert-info py-2 text-center">
                    Nie masz jeszcze żadnych szablonów. <Link to="javascript:void(0)" onClick={handleAdd}>Utwórz pierwszy szablon</Link> od nowa lub przejdź do <Link to="/">kategorii</Link> i&nbsp;utwórz szablon na podstawie wybranej checklisty.
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={allTemplates.map(item => item.id)}
                        strategy={verticalListSortingStrategy}
                    >
                        <ul className="list-group">
                            {allTemplates.map(template => (
                                <SortableTemplate
                                    key={template.id}
                                    template={template}
                                    isDraggable={allTemplates.length > 1 && !editingId}
                                    isEditing={editingId === template.id}
                                    editingValue={editingId === template.id ? editingValue : ""}
                                    setEditingValue={setEditingValue}
                                    editingDescription={editingId === template.id ? editingDescription : ""}
                                    setEditingDescription={setEditingDescription}
                                    onSave={handleSave}
                                    onCancel={handleCancel}
                                    error={editingId === template.id ? error : ""}
                                    inputRef={inputRef}
                                />
                            ))}
                        </ul>
                    </SortableContext>
                </DndContext>
            )}
        </div>
    );
}