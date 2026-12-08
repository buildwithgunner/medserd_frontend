import Swal from 'sweetalert2'

export const swal = {
  success: (title, text = '') =>
    Swal.fire({
      icon: 'success',
      title,
      text,
      confirmButtonColor: '#059669', // emerald-600
      timer: 2500,
      timerProgressBar: true,
    }),

  error: (title, text = '') =>
    Swal.fire({
      icon: 'error',
      title,
      text,
      confirmButtonColor: '#dc2626',
    }),

  warning: (title, text = '') =>
    Swal.fire({
      icon: 'warning',
      title,
      text,
      confirmButtonColor: '#d97706',
    }),

  // Confirmation dialog (returns true/false)
  confirm: async (title, text = 'This action cannot be undone.') => {
    const result = await Swal.fire({
      title,
      text,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, continue',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
    })
    return result.isConfirmed
  },
}