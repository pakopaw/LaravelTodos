import { useEffect, useState, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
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

export default function TemplateTask() {
    const { checklistTemplateId } = useParams();
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [editingValue, setEditingValue] = useState("");
    const [editingDescription, setEditingDescription] = useState("");
    const [addingNew, setAddingNew] = useState(false);
    const [error, setError] = useState("");
    const [templateName, setTemplateName] = useState("");
    const [editingTemplateName, setEditingTemplateName] = useState(false);
    const [editingTemplateValue, setEditingTemplateValue] = useState("");
    const [templateError, setTemplateError] = useState("");
    const [templateDescription, setTemplateDescription] = useState("");
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [categories, setCategories] = useState([]);
    const [loadingCategories, setLoadingCategories] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState("");
    const [checklistName, setChecklistName] = useState("");
    const [creatingChecklist, setCreatingChecklist] = useState(false);
    const newTaskRef = useRef(null);
    const inputRef = useRef(null);
    const templateInputRef = useRef(null);
    const navigate = useNavigate();

    const token = localStorage.getItem('token');
    const apiConfig = {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    // Pobierz nazwę szablonu
    const fetchTemplateName = async () => {
        try {
            const res = await axios.get(`${API_URL}/checklist-templates/${checklistTemplateId}`, apiConfig);
            setTemplateName(res.data.name || "");
            setTemplateDescription(res.data.description || "");
            setChecklistName(res.data.name || ""); // Ustaw domyślną nazwę checklisty
        } catch {
            setTemplateName("");
            setTemplateDescription("");
            setChecklistName("");
        }
    };

    // Pobierz zadania dla szablonu
    const fetchTasks = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/template-tasks?checklist_template_id=${checklistTemplateId}`, apiConfig);
            setTasks(Array.isArray(res.data) ? res.data : []);
        } catch {
            setTasks([]);
        }
        setLoading(false);
    };

    // Pobierz kategorie użytkownika
    const fetchCategories = async () => {
        setLoadingCategories(true);
        try {
            const res = await axios.get(`${API_URL}/categories`, apiConfig);
            setCategories(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Błąd pobierania kategorii:", error);
            setCategories([]);
        }
        setLoadingCategories(false);
    };

    useEffect(() => {
        fetchTemplateName();
        fetchTasks();
    }, [checklistTemplateId]);

    // Obsługa tworzenia checklisty z szablonu
    const handleCreateChecklist = () => {
        setShowCreateModal(true);
        fetchCategories();
        setChecklistName(templateName); // Ustaw nazwę szablonu jako domyślną
    };

    const handleCreateChecklistSubmit = async () => {
        if (!checklistName.trim()) {
            setError("Nazwa checklisty nie może być pusta.");
            return;
        }

        if (!selectedCategory) {
            setError("Proszę wybrać kategorię.");
            return;
        }

        setCreatingChecklist(true);
        setError("");

        try {
            const response = await axios.post(
                `${API_URL}/checklists/create-from-template-checklist/${checklistTemplateId}/category/${selectedCategory}`,
                { name: checklistName.trim() },
                apiConfig
            );

            // Pobierz ID nowo utworzonej checklisty
            const checklistId = response.data.checklist?.id || response.data.id;

            if (checklistId) {
                setShowCreateModal(false);
                setCreatingChecklist(false);

                // Przekieruj do nowo utworzonej checklisty
                navigate(`/tasks/${checklistId}`);
            }
        } catch (error) {
            console.error("Błąd tworzenia checklisty:", error);
            setError(error.response?.data?.message || "Wystąpił błąd podczas tworzenia checklisty.");
            setCreatingChecklist(false);
        }
    };

    const handleAdd = () => {
        setAddingNew(true);
        setEditingId("new");
        setEditingValue("");
        setEditingDescription("");
        setError("");
        setTimeout(() => {
            if (newTaskRef.current) {
                newTaskRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
            }
        }, 100);
    };

    const handleEdit = (item) => {
        setEditingId(item.id);
        setEditingValue(item.name);
        setEditingDescription(item.description || "");
        setAddingNew(false);
        setError("");
    };

    const handleSave = async (valueFromInput) => {
        // Użyj wartości z inputa, jeśli została przekazana, w przeciwnym razie użyj editingValue
        const name = (valueFromInput || editingValue || inputRef.current?.value || "").trim();
        if (!name) {
            setError("Nazwa zadania nie może być pusta.");
            return;
        }

        // Pobierz opis z textarea, jeśli jest dostępny
        const descriptionTextarea = document.querySelector(`textarea[key*="textarea-desc-${editingId}"]`);
        const description = descriptionTextarea?.value || editingDescription;

        try {
            if (addingNew) {
                await axios.post(`${API_URL}/template-tasks`, {
                    name,
                    description: description.trim() || null,
                    checklist_template_id: checklistTemplateId
                }, apiConfig);
            } else {
                await axios.patch(`${API_URL}/template-tasks/${editingId}`, {
                    name,
                    description: description.trim() || null
                }, apiConfig);
            }

            setEditingId(null);
            setEditingValue("");
            setEditingDescription("");
            setAddingNew(false);
            setError("");
            fetchTasks();
        } catch (error) {
            console.error("Błąd zapisywania zadania szablonu:", error);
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

    const handleDelete = async (item) => {
        if (window.confirm(`Czy na pewno chcesz usunąć zadanie "${item.name}"?`)) {
            try {
                await axios.delete(`${API_URL}/template-tasks/${item.id}`, apiConfig);
                fetchTasks();
            } catch (error) {
                console.error("Błąd usuwania zadania:", error);
                setError("Wystąpił błąd podczas usuwania zadania.");
            }
        }
    };

    const handleEditTemplateName = () => {
        setEditingTemplateName(true);
        setEditingTemplateValue(templateName);
        setTemplateError("");
        setTimeout(() => {
            if (templateInputRef.current) {
                templateInputRef.current.focus();
                const length = templateName.length;
                templateInputRef.current.setSelectionRange(length, length);
            }
        }, 0);
    };

    const handleSaveTemplateName = async () => {
        const name = (templateInputRef.current?.value || editingTemplateValue || "").trim();
        if (!name) {
            setTemplateError("Nazwa szablonu nie może być pusta.");
            return;
        }
        try {
            await axios.patch(`${API_URL}/checklist-templates/${checklistTemplateId}`, { name }, apiConfig);
            setTemplateName(name);
            setEditingTemplateName(false);
            setEditingTemplateValue("");
            setTemplateError("");
        } catch (e) {
            setTemplateError("Błąd podczas zapisywania nazwy szablonu.");
        }
    };

    const handleCancelTemplateName = () => {
        setEditingTemplateName(false);
        setEditingTemplateValue("");
        setTemplateError("");
    };

    const handleTemplateNameKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleSaveTemplateName();
        } else if (e.key === "Escape") {
            handleCancelTemplateName();
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = tasks.findIndex(item => item.id === active.id);
        const newIndex = tasks.findIndex(item => item.id === over.id);

        const newTasks = arrayMove(tasks, oldIndex, newIndex);
        setTasks(newTasks);

        try {
            await axios.patch(
                `${API_URL}/template-tasks/${active.id}`,
                { ordering: newIndex + 1 },
                apiConfig
            );
        } catch {
            fetchTasks();
        }
    };

    function SortableTask({ item, isDraggable, isEditing, editingValue, setEditingValue,
                              editingDescription, setEditingDescription, onSave, onCancel,
                              error, inputRef }) {
        const {
            attributes,
            listeners,
            setNodeRef,
            transform,
            transition,
            isDragging
        } = useSortable({ id: item.id });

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
            background: isDragging ? "#f8f9fa" : undefined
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
                ref={item.id === "new" ? (el) => { setNodeRef(el); newTaskRef.current = el; } : setNodeRef}
                style={style}
                className="list-group-item d-flex justify-content-between align-items-center"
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
                                        key={`input-name-${item.id}-${isEditing ? 'editing' : 'view'}`}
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
                                        placeholder="Nazwa zadania"
                                        maxLength={255}
                                        style={{ width: "100%" }}
                                    />
                                    <textarea
                                        key={`textarea-desc-${item.id}-${isEditing ? 'editing' : 'view'}`}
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
                                    <span className="flex-grow-1 ms-1">
                                        {item.name}
                                    </span>
                                </>
                            )}
                        </>
                    )}

                    {!isDraggable && isEditing && (
                        <div className="w-100">
                            <input
                                key={`input-name-${item.id}-${isEditing ? 'editing' : 'view'}`}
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
                                placeholder="Nazwa zadania"
                                maxLength={255}
                                style={{ width: "100%" }}
                            />
                            <textarea
                                key={`textarea-desc-${item.id}-${isEditing ? 'editing' : 'view'}`}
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
                            {item.name}
                            {item.description && (
                                <div className="text-muted small mt-1">
                                    {item.description}
                                </div>
                            )}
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
                    ) : (
                        <>
                            <button
                                className="btn btn-sm link-primary me-2 px-1"
                                title="Edytuj"
                                onClick={e => { e.stopPropagation(); handleEdit(item); }}
                            >
                                <i className="fas fa-pencil"></i>
                            </button>
                            <button
                                className="btn btn-sm link-danger px-1"
                                title="Usuń"
                                onClick={e => { e.stopPropagation(); handleDelete(item); }}
                            >
                                <i className="fas fa-times"></i>
                            </button>
                        </>
                    )}
                </span>
            </li>
        );
    }

    const allTasks = addingNew
        ? [...tasks, { id: "new", name: "", description: "" }]
        : tasks;

    return (
        <div className="container max-width-800 mt-5">
            <div className="d-flex align-items-center justify-content-between mb-2">
                <nav aria-label="breadcrumb" className="me-3">
                    <ol className="breadcrumb mb-0 text-xs">
                        <li className="breadcrumb-item">
                            <Link to="/">Wszystkie kategorie</Link>
                        </li>
                        <li className="breadcrumb-item">
                            <Link to="/checklist-templates">Szablony</Link>
                        </li>
                        <li className="breadcrumb-item active" aria-current="page">
                            {templateName}
                        </li>
                    </ol>
                </nav>
                <UserMenu />
            </div>

            <div className="d-flex justify-content-between align-items-center mb-4">
                {editingTemplateName ? (
                    <div className="d-flex align-items-center gap-2 flex-grow-1 me-3">
                        <input
                            ref={templateInputRef}
                            type="text"
                            className={`form-control ${templateError ? "is-invalid" : ""}`}
                            defaultValue={editingTemplateValue}
                            onChange={() => {
                                if (templateError) setTemplateError("");
                            }}
                            onBlur={() => {
                                if (templateInputRef.current) {
                                    setEditingTemplateValue(templateInputRef.current.value);
                                }
                            }}
                            onKeyDown={handleTemplateNameKeyDown}
                            placeholder="Nazwa szablonu"
                            maxLength={255}
                            style={{ fontSize: "1.5rem", fontWeight: "500" }}
                        />
                        <button
                            className="btn btn-success btn-sm"
                            title="Zatwierdź"
                            onClick={handleSaveTemplateName}
                        >
                            <i className="fas fa-check"></i>
                        </button>
                        <button
                            className="btn btn-secondary btn-sm"
                            title="Anuluj"
                            onClick={handleCancelTemplateName}
                        >
                            <i className="fas fa-times"></i>
                        </button>
                        {templateError && (
                            <div className="invalid-feedback" style={{ display: "block", fontSize: "0.85em" }}>
                                {templateError}
                            </div>
                        )}
                    </div>
                ) : (
                    <div>
                        <h1 className="h3 mb-0 d-flex align-items-center gap-2">
                            {templateName}
                            <button
                                className="btn link-secondary ms-1 px-1 opacity-50"
                                title="Edytuj nazwę szablonu"
                                onClick={handleEditTemplateName}
                                disabled={addingNew || editingId || showCreateModal}
                            >
                                <i className="fas fa-pencil"></i>
                            </button>
                        </h1>
                        {templateDescription && (
                            <p className="text-muted mb-0 mt-1">{templateDescription}</p>
                        )}
                    </div>
                )}
                <div className="d-flex gap-2">
                    <button
                        className="btn btn-primary"
                        onClick={handleAdd}
                        disabled={addingNew || editingId || showCreateModal || editingTemplateName}
                    >
                        <i className="fas fa-plus me-1"></i>Dodaj zadanie
                    </button>
                </div>
            </div>

            {/* Modal tworzenia checklisty */}
            {showCreateModal && (
                <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Utwórz checklistę z szablonu</h5>
                                <button
                                    type="button"
                                    className="btn-close"
                                    onClick={() => {
                                        setShowCreateModal(false);
                                        setSelectedCategory("");
                                        setChecklistName(templateName);
                                        setError("");
                                    }}
                                    disabled={creatingChecklist}
                                ></button>
                            </div>
                            <div className="modal-body">
                                <div className="mb-3">
                                    <label htmlFor="checklistName" className="form-label">
                                        Nazwa checklisty *
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        id="checklistName"
                                        value={checklistName}
                                        onChange={(e) => {
                                            setChecklistName(e.target.value);
                                            if (error) setError("");
                                        }}
                                        disabled={creatingChecklist}
                                        maxLength={255}
                                    />
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="categorySelect" className="form-label">
                                        Wybierz kategorię *
                                    </label>
                                    {loadingCategories ? (
                                        <div className="d-flex align-items-center">
                                            <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                                            <span>Ładowanie kategorii...</span>
                                        </div>
                                    ) : categories.length === 0 ? (
                                        <div className="alert alert-warning py-2">
                                            Nie masz żadnych kategorii.
                                            <Link to="/" className="alert-link ms-1">
                                                Utwórz najpierw kategorię
                                            </Link>
                                        </div>
                                    ) : (
                                        <select
                                            className="form-select"
                                            id="categorySelect"
                                            value={selectedCategory}
                                            onChange={(e) => {
                                                setSelectedCategory(e.target.value);
                                                if (error) setError("");
                                            }}
                                            disabled={creatingChecklist}
                                        >
                                            <option value="">Wybierz kategorię</option>
                                            {categories.map(category => (
                                                <option key={category.id} value={category.id}>
                                                    {category.name}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>

                                {error && (
                                    <div className="alert alert-danger py-2" role="alert">
                                        {error}
                                    </div>
                                )}
                            </div>
                            <div className="modal-footer">
                                <div className="d-flex justify-content-between w-100">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => {
                                            setShowCreateModal(false);
                                            setSelectedCategory("");
                                            setChecklistName(templateName);
                                            setError("");
                                        }}
                                        disabled={creatingChecklist}
                                    >
                                        Anuluj
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={handleCreateChecklistSubmit}
                                        disabled={creatingChecklist || !checklistName.trim() || !selectedCategory}
                                    >
                                        {creatingChecklist ? (
                                            <>
                                                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                                Tworzenie...
                                            </>
                                        ) : (
                                            'Utwórz checklistę'
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="text-center py-5">
                    <div className="spinner-border" role="status"></div>
                </div>
            ) : allTasks.length === 0 ? (
                <div className="alert alert-info py-2 text-center">
                    Nie ma jeszcze żadnego zadania w tym szablonie.
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={allTasks.map(item => item.id)}
                        strategy={verticalListSortingStrategy}
                    >
                        <ul className="list-group">
                            {allTasks.map(item => (
                                <SortableTask
                                    key={item.id}
                                    item={item}
                                    isDraggable={allTasks.length > 1 && !editingId}
                                    isEditing={editingId === item.id}
                                    editingValue={editingId === item.id ? editingValue : ""}
                                    setEditingValue={setEditingValue}
                                    editingDescription={editingId === item.id ? editingDescription : ""}
                                    setEditingDescription={setEditingDescription}
                                    onSave={handleSave}
                                    onCancel={handleCancel}
                                    error={editingId === item.id ? error : ""}
                                    inputRef={inputRef}
                                />
                            ))}
                        </ul>
                    </SortableContext>
                </DndContext>
            )}

            {tasks.length > 0 && (
                <p className="text-end">
                    <button
                        className="btn btn-link p-0 mt-4 text-decoration-none text-sm"
                        onClick={handleCreateChecklist}
                        disabled={addingNew || editingId || showCreateModal}
                    >
                        <i className="fa fa-file-export me-1"></i> Utwórz checklistę z szablonu
                    </button>
                </p>
            )}
        </div>
    );
}