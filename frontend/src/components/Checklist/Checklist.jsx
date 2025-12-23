import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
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

export default function Checklist() {
    const { id: categoryId } = useParams();
    const [checklists, setChecklists] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [editingValue, setEditingValue] = useState("");
    const [addingNew, setAddingNew] = useState(false);
    const [error, setError] = useState("");
    const [categoryName, setCategoryName] = useState("");
    const [editingCategoryName, setEditingCategoryName] = useState(false);
    const [editingCategoryValue, setEditingCategoryValue] = useState("");
    const [categoryError, setCategoryError] = useState("");
    const [showTemplateModal, setShowTemplateModal] = useState(false);
    const [templates, setTemplates] = useState([]);
    const [loadingTemplates, setLoadingTemplates] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const newChecklistRef = useRef(null);
    const inputRef = useRef(null);
    const categoryInputRef = useRef(null);
    const navigate = useNavigate();

    const token = localStorage.getItem('token');
    const apiConfig = {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    // Pobierz nazwę kategorii
    const fetchCategoryName = async () => {
        try {
            const res = await axios.get(`${API_URL}/categories/${categoryId}`, apiConfig);
            setCategoryName(res.data.name || "");
        } catch {
            setCategoryName("");
        }
    };

    // Pobierz checklisty i liczbę zadań dla każdej
    const fetchChecklists = async () => {
        setLoading(true);
        try {
            const [checkRes, taskRes] = await Promise.all([
                axios.get(`${API_URL}/checklists?category_id=${categoryId}`, apiConfig),
                axios.get(`${API_URL}/tasks`, apiConfig)
            ]);
            const checklists = Array.isArray(checkRes.data) ? checkRes.data : [];
            const tasks = Array.isArray(taskRes.data) ? taskRes.data : [];
            // Zlicz zadania dla każdej checklisty
            const stats = {};
            tasks.forEach(task => {
                if (!stats[task.checklist_id]) stats[task.checklist_id] = { done: 0, all: 0 };
                stats[task.checklist_id].all += 1;
                if (task.status === 10) stats[task.checklist_id].done += 1; // STATUS_DONE
            });
            const checklistsWithStats = checklists.map(ch => ({
                ...ch,
                doneCount: stats[ch.id]?.done || 0,
                allCount: stats[ch.id]?.all || 0
            }));
            setChecklists(checklistsWithStats);
            return checklistsWithStats;
        } catch {
            setChecklists([]);
            return [];
        } finally {
            setLoading(false);
        }
    };

    // Pobierz szablony checklist
    const fetchTemplates = async () => {
        setLoadingTemplates(true);
        try {
            const res = await axios.get(`${API_URL}/checklist-templates`, apiConfig);
            setTemplates(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Błąd pobierania szablonów:", error);
            setTemplates([]);
        }
        setLoadingTemplates(false);
    };

    useEffect(() => {
        fetchCategoryName();
        fetchChecklists();
    }, [categoryId]);

    const handleAdd = () => {
        setAddingNew(true);
        setEditingId("new");
        setEditingValue("");
        setError("");
        setTimeout(() => {
            if (newChecklistRef.current) {
                newChecklistRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
            }
        }, 100);
    };

    // Obsługa tworzenia z szablonu
    const handleAddFromTemplate = () => {
        setShowTemplateModal(true);
        fetchTemplates();
    };

    const handleSelectTemplate = async () => {
        if (!selectedTemplate) {
            setError("Proszę wybrać szablon.");
            return;
        }

        try {
            await axios.post(
                `${API_URL}/checklists/create-from-template-checklist/${selectedTemplate}/category/${categoryId}`,
                {},
                apiConfig
            );
            setShowTemplateModal(false);
            setSelectedTemplate(null);
            
            // Pobierz zaktualizowaną listę checklist
            const updatedChecklists = await fetchChecklists();
            
            // Znajdź nowo utworzoną checklistę (największe ID = najnowsza)
            if (updatedChecklists.length > 0) {
                const newChecklist = updatedChecklists.reduce((latest, current) => 
                    current.id > latest.id ? current : latest
                );
                
                // Zasymuluj kliknięcie przycisku Edytuj
                setTimeout(() => {
                    handleEdit(newChecklist);
                }, 100);
            }
        } catch (error) {
            console.error("Błąd tworzenia checklisty z szablonu:", error);
            setError("Wystąpił błąd podczas tworzenia checklisty z szablonu.");
        }
    };

    const handleEdit = (item) => {
        setEditingId(item.id);
        setEditingValue(item.name);
        setAddingNew(false);
        setError("");
    };

    const handleClone = async (item) => {
        try {
            await axios.post(`${API_URL}/checklists/${item.id}`, {}, apiConfig);
            await fetchChecklists();
        } catch (e) {
            setError("Błąd podczas powielania checklisty.");
        }
    };

    const handleSave = async (valueFromInput) => {
        // Użyj wartości z inputa, jeśli została przekazana, w przeciwnym razie użyj editingValue
        const name = (valueFromInput || editingValue || inputRef.current?.value || "").trim();
        if (!name) {
            setError("Nazwa checklisty nie może być pusta.");
            return;
        }
        if (addingNew) {
            await axios.post(`${API_URL}/checklists`, { name, category_id: categoryId }, apiConfig);
        } else {
            await axios.patch(`${API_URL}/checklists/${editingId}`, { name }, apiConfig);
        }
        setEditingId(null);
        setEditingValue("");
        setAddingNew(false);
        setError("");
        fetchChecklists();
    };

    const handleCancel = () => {
        if (addingNew) {
            setAddingNew(false);
        }
        setEditingId(null);
        setEditingValue("");
        setError("");
    };

    const handleDelete = async (item) => {
        if (window.confirm(`Czy na pewno chcesz usunąć checklistę "${item.name}"?`)) {
            await axios.delete(`${API_URL}/checklists/${item.id}`, apiConfig);
            fetchChecklists();
        }
    };

    const handleEditCategoryName = () => {
        setEditingCategoryName(true);
        setEditingCategoryValue(categoryName);
        setCategoryError("");
        setTimeout(() => {
            if (categoryInputRef.current) {
                categoryInputRef.current.focus();
                const length = categoryName.length;
                categoryInputRef.current.setSelectionRange(length, length);
            }
        }, 0);
    };

    const handleSaveCategoryName = async () => {
        const name = (categoryInputRef.current?.value || editingCategoryValue || "").trim();
        if (!name) {
            setCategoryError("Nazwa kategorii nie może być pusta.");
            return;
        }
        try {
            await axios.patch(`${API_URL}/categories/${categoryId}`, { name }, apiConfig);
            setCategoryName(name);
            setEditingCategoryName(false);
            setEditingCategoryValue("");
            setCategoryError("");
        } catch (e) {
            setCategoryError("Błąd podczas zapisywania nazwy kategorii.");
        }
    };

    const handleCancelCategoryName = () => {
        setEditingCategoryName(false);
        setEditingCategoryValue("");
        setCategoryError("");
    };

    const handleCategoryNameKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleSaveCategoryName();
        } else if (e.key === "Escape") {
            handleCancelCategoryName();
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
    );

    const handleDragEnd = async (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = checklists.findIndex(item => item.id === active.id);
        const newIndex = checklists.findIndex(item => item.id === over.id);

        const newChecklists = arrayMove(checklists, oldIndex, newIndex);
        setChecklists(newChecklists);

        try {
            await axios.patch(
                `${API_URL}/checklists/${active.id}`,
                { ordering: newIndex + 1 },
                apiConfig
            );
        } catch {
            fetchChecklists();
        }
    };

    function SortableChecklist({ item, isDraggable, isEditing, editingValue, setEditingValue, onSave, onCancel, error, inputRef }) {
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

        const isComplete = item.allCount > 0 && item.doneCount >= item.allCount;
        const style = {
            transform: CSS.Transform.toString(transform),
            transition,
            opacity: isDragging ? 0.5 : 1,
            background: isDragging ? "#f8f9fa" : undefined,
            cursor: (!isEditing && item.id !== "new") ? "pointer" : "default"
        };

        // Kliknięcie w <li> - nawigacja do /tasks/:id
        const handleLiClick = (e) => {
            if (isEditing || item.id === "new") return;
            if (e.target.closest("button")) return;
            navigate(`/tasks/${item.id}`);
        };

        const handleKeyDown = (e) => {
            if (e.key === "Enter") {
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
                ref={item.id === "new" ? (el) => { setNodeRef(el); newChecklistRef.current = el; } : setNodeRef}
                style={style}
                className={`list-group-item d-flex justify-content-between align-items-center${isComplete ? " bg-success-subtle border-success" : ""}`}
                onClick={handleLiClick}
            >
                <span className="d-flex align-items-center w-100">
                    {isDraggable && !isEditing && (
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
                    )}
                    {isEditing ? (
                        <div className="flex-grow-1" style={{ minWidth: 0 }}>
                            <input
                                key={`input-${item.id}-${editingId}`}
                                ref={inputRef}
                                type="text"
                                className={`form-control form-control-sm ${error ? "is-invalid" : ""}`}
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
                                placeholder={item.id === "new" ? "Nowa checklista" : "Twoja checklista"}
                                maxLength={255}
                                style={{ width: "100%" }}
                            />
                            {error && (
                                <div className="invalid-feedback" style={{ display: "block", fontSize: "0.85em" }}>
                                    {error}
                                </div>
                            )}
                        </div>
                    ) : (
                        <span className="flex-grow-1">
                            {item.name}
                            <span className={`category-count ms-1 small text-secondary ${isComplete ? 'opacity-75' : 'opacity-50'}`}>
                                (<span className="text-success">{item.doneCount}</span>/{item.allCount})
                            </span>
                        </span>
                    )}
                </span>
                <span className="d-flex align-items-start ms-2">
                    {isEditing ? (
                        <>
                            <button
                                className="btn btn-success btn-sm me-1"
                                title="Zatwierdź"
                                onClick={onSave}
                            >
                                <i className="fas fa-check"></i>
                            </button>
                            <button
                                className="btn btn-secondary btn-sm"
                                title="Anuluj"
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
                                className="btn btn-sm link-secondary me-2 px-1 opacity-50"
                                title="Powiel"
                                onClick={e => { e.stopPropagation(); handleClone(item); }}
                            >
                                <i className="far fa-clone"></i>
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

    const allChecklists = addingNew
        ? [...checklists, { id: "new", name: "", doneCount: 0, allCount: 0 }]
        : checklists;

    return (
        <div className="container max-width-800 mt-5">
            <div className="d-flex align-items-center justify-content-between mb-2">
                <nav aria-label="breadcrumb" className="me-3">
                    <ol className="breadcrumb mb-0 text-xs">
                        <li className="breadcrumb-item">
                            <Link to="/">Wszystkie kategorie</Link>
                        </li>
                        <li className="breadcrumb-item active" aria-current="page">
                            {categoryName}
                        </li>
                    </ol>
                </nav>
                <UserMenu />
            </div>
            <div className="d-flex justify-content-between align-items-center mb-4">
                {editingCategoryName ? (
                    <div className="d-flex align-items-center gap-2 flex-grow-1 me-3">
                        <input
                            ref={categoryInputRef}
                            type="text"
                            className={`form-control ${categoryError ? "is-invalid" : ""}`}
                            defaultValue={editingCategoryValue}
                            onChange={() => {
                                if (categoryError) setCategoryError("");
                            }}
                            onBlur={() => {
                                if (categoryInputRef.current) {
                                    setEditingCategoryValue(categoryInputRef.current.value);
                                }
                            }}
                            onKeyDown={handleCategoryNameKeyDown}
                            placeholder="Nazwa kategorii"
                            maxLength={255}
                            style={{ fontSize: "1.5rem", fontWeight: "500" }}
                        />
                        <button
                            className="btn btn-success btn-sm"
                            title="Zatwierdź"
                            onClick={handleSaveCategoryName}
                        >
                            <i className="fas fa-check"></i>
                        </button>
                        <button
                            className="btn btn-secondary btn-sm"
                            title="Anuluj"
                            onClick={handleCancelCategoryName}
                        >
                            <i className="fas fa-times"></i>
                        </button>
                        {categoryError && (
                            <div className="invalid-feedback" style={{ display: "block", fontSize: "0.85em" }}>
                                {categoryError}
                            </div>
                        )}
                    </div>
                ) : (
                    <h1 className="h3 mb-0 d-flex align-items-center gap-2">
                        {categoryName}
                        <button
                            className="btn link-secondary ms-1 px-1 opacity-50"
                            title="Edytuj nazwę kategorii"
                            onClick={handleEditCategoryName}
                            disabled={addingNew || editingId || showTemplateModal}
                        >
                            <i className="fas fa-pencil"></i>
                        </button>
                    </h1>
                )}
                <div className="d-flex gap-2">
                    <button
                        className="btn btn-primary"
                        onClick={handleAdd}
                        disabled={addingNew || editingId || showTemplateModal || editingCategoryName}
                    >
                        <i className="fas fa-plus me-1"></i>Dodaj checklistę
                    </button>
                </div>
            </div>

            {/* Modal wyboru szablonu */}
            {showTemplateModal && (
                <div className="modal fade show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 className="modal-title">Wybierz szablon</h5>
                                <button
                                    type="button"
                                    className="btn-close"
                                    onClick={() => {
                                        setShowTemplateModal(false);
                                        setSelectedTemplate(null);
                                        setError("");
                                    }}
                                ></button>
                            </div>
                            <div className="modal-body">
                                {loadingTemplates ? (
                                    <div className="text-center py-3">
                                        <div className="spinner-border spinner-border-sm" role="status"></div>
                                        <span className="ms-2">Ładowanie szablonów...</span>
                                    </div>
                                ) : templates.length === 0 ? (
                                    <div className="alert alert-info py-2 text-center">
                                        Nie masz jeszcze żadnych szablonów.
                                    </div>
                                ) : (
                                    <div className="list-group">
                                        {templates.map(template => (
                                            <button
                                                key={template.id}
                                                type="button"
                                                className={`list-group-item list-group-item-action ${selectedTemplate === template.id ? 'active' : ''}`}
                                                onClick={() => {
                                                    setSelectedTemplate(template.id);
                                                    setError("");
                                                }}
                                            >
                                                <div className="d-flex justify-content-between align-items-center">
                                                    <span>{template.name}</span>
                                                    {template.taskCount > 0 && (
                                                        <span className="badge bg-secondary rounded-pill">
                                                            {template.taskCount} zadań
                                                        </span>
                                                    )}
                                                </div>
                                                {template.description && (
                                                    <small className={`d-block mt-1 ${selectedTemplate === template.id ? 'text-light' : 'text-muted'}`}>
                                                        {template.description}
                                                    </small>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {error && (
                                    <div className="alert alert-danger mt-3 py-2" role="alert">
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
                                            setShowTemplateModal(false);
                                            setSelectedTemplate(null);
                                            setError("");
                                        }}
                                    >
                                        Anuluj
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={handleSelectTemplate}
                                        disabled={!selectedTemplate || loadingTemplates}
                                    >
                                        Utwórz checklistę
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
            ) : allChecklists.length === 0 ? (
                <div className="alert alert-info py-2 text-center">
                    Nie ma jeszcze żadnej checklisty w tej kategorii.
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={allChecklists.map(item => item.id)}
                        strategy={verticalListSortingStrategy}
                    >
                        <ul className="list-group">
                            {allChecklists.map(item => (
                                <SortableChecklist
                                    key={item.id}
                                    item={item}
                                    isDraggable={allChecklists.length > 1 && !editingId}
                                    isEditing={editingId === item.id}
                                    editingValue={editingId === item.id ? editingValue : ""}
                                    setEditingValue={setEditingValue}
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

            <p className="text-end">
                <button
                    className="btn btn-link p-0 mt-4 text-decoration-none text-sm"
                    onClick={handleAddFromTemplate}
                    disabled={addingNew || editingId || showTemplateModal}
                >
                    <i className="fa fa-file-import me-1"></i> Utwórz checklistę z wybranego szablonu
                </button>
            </p>
        </div>
    );
}